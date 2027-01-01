import { randomUUID } from 'node:crypto'

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common'

import { SOCKET_EMITTER } from '@repo/agenda/notifications'
import { Prisma, type User } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import type { SocketEmitter } from '@repo/infra/redis/socket-emitter'
import {
  AccessTokens,
  type AuthUser,
  RevokedSessions,
  createRefreshToken,
  hashPassword,
  needsRehash,
  parseRefreshToken,
  verifyPassword,
} from '@repo/nest-common/auth'
import {
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  sessionRoom,
  userRoom,
} from '@repo/socket-events'

import { AuthRegistration, env } from '../env'
import type { CreateUploadDto } from '../files/dto/create-upload.dto'
import {
  AVATAR_PREFIX,
  FilesService,
  IMAGE_TYPES,
} from '../files/files.service'
import type { ChangePasswordDto } from './dto/change-password.dto'
import type { LoginDto } from './dto/login.dto'
import type { RegisterDto } from './dto/register.dto'
import type { UpdateProfileDto } from './dto/update-profile.dto'

/** Who is signing in, stored on the session. */
export interface ClientMeta {
  ip?: string
  userAgent?: string
}

/** A signed-in session: the user and both tokens (the controller decides how to send them). */
export interface IssuedSession {
  user: Omit<User, 'passwordHash'>
  accessToken: string
  refreshToken: string
  expiresIn: number
}

/** Never sent to clients or kept in memory longer than needed. */
const OMIT_SECRET = { passwordHash: true } as const

/** A refresh token replaced less than this ago is still accepted once (two tabs refreshing at once). */
const ROTATION_GRACE_MS = 60_000

const DAY_MS = 86_400_000

/** Profile photos: small raster images only (no SVG: it can carry script). */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/**
 * Provider-agnostic sessions: password sign-in today; SSO (Keycloak / OIDC) only has to find or
 * create the `User` and call `issue()`.
 */
@Injectable()
export class AuthService {
  /** Compared against when the user does not exist, so timing does not reveal accounts. */
  private readonly dummyHash = hashPassword('timing-equaliser')

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    @Inject(AccessTokens) private readonly tokens: AccessTokens,
    @Inject(RevokedSessions) private readonly revoked: RevokedSessions,
    // Global via NotificationsCoreModule; absent only in tests that leave it out
    @Optional()
    @Inject(SOCKET_EMITTER)
    private readonly sockets?: SocketEmitter<ServerToClientEvents>,
  ) {}

  private readonly logger = new Logger(AuthService.name)

  async register(dto: RegisterDto, meta: ClientMeta): Promise<IssuedSession> {
    if (env.AUTH_REGISTRATION !== AuthRegistration.Open)
      throw new ForbiddenException('Registration is closed')
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        username: dto.username,
        name: dto.name,
        passwordHash: await hashPassword(dto.password),
      },
      omit: OMIT_SECRET,
    }) // duplicate email / username → 409 (PrismaExceptionFilter)
    return this.issue(user, meta)
  }

  async login({ login, password }: LoginDto, meta: ClientMeta) {
    const found = await this.prisma.user.findUnique({
      where: login.includes('@') ? { email: login } : { username: login },
    })
    const valid = await verifyPassword(
      password,
      found?.passwordHash ?? (await this.dummyHash),
    )
    if (!found?.passwordHash || !valid || found.disabledAt)
      throw new UnauthorizedException('Invalid login or password')
    const { passwordHash, ...user } = found
    if (needsRehash(passwordHash))
      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(password) },
      })
    return this.issue(user, meta)
  }

  /** New session for a user another sign-in method (OAuth) identified. */
  async issueFor(userId: string, meta: ClientMeta): Promise<IssuedSession> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      omit: OMIT_SECRET,
    })
    if (!user || user.disabledAt) throw new UnauthorizedException()
    return this.issue(user, meta)
  }

  /** New session (device) for a user who proved who they are. */
  async issue(
    user: IssuedSession['user'],
    meta: ClientMeta,
  ): Promise<IssuedSession> {
    // v4, not the table's uuid(7) default: the id is half of the refresh token, so it carries no time
    const id = randomUUID()
    const { token, hash } = createRefreshToken(id)
    await this.prisma.session.create({
      data: {
        id,
        userId: user.id,
        tokenHash: hash,
        expiresAt: this.refreshExpiry(),
        ...this.client(meta),
      },
    })
    return this.tokensFor(user, id, token)
  }

  /**
   * Rotates the refresh token. A token that is neither the current one nor the one replaced
   * within the grace period has been reused (stolen copy): the whole session is revoked.
   */
  async refresh(
    refreshToken: string | undefined,
    meta: ClientMeta,
    retried = false,
  ): Promise<IssuedSession> {
    const parsed = refreshToken ? parseRefreshToken(refreshToken) : null
    if (!parsed) throw new UnauthorizedException()
    const session = await this.prisma.session.findUnique({
      where: { id: parsed.sessionId },
      include: { user: { omit: OMIT_SECRET } },
    })
    const now = Date.now()
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= now ||
      session.user.disabledAt
    )
      throw new UnauthorizedException()

    const isCurrent = session.tokenHash === parsed.hash
    const isRecent =
      session.prevTokenHash === parsed.hash &&
      !!session.rotatedAt &&
      now - session.rotatedAt.getTime() < ROTATION_GRACE_MS
    if (!isCurrent && !isRecent) {
      await this.revoke(session.id)
      throw new UnauthorizedException()
    }

    const { token, hash } = createRefreshToken(session.id)
    // Conditional on the hash we read: a concurrent refresh that won the race makes this one retry
    const { count } = await this.prisma.session.updateMany({
      where: { id: session.id, tokenHash: session.tokenHash, revokedAt: null },
      data: {
        tokenHash: hash,
        // The token being replaced stays valid for the grace window, also when a concurrent refresh replaced it
        prevTokenHash: session.tokenHash,
        rotatedAt: new Date(now),
        expiresAt: this.refreshExpiry(),
        ...this.client(meta),
      },
    })
    // One retry: a second lost race means the session keeps changing under us
    if (count === 0) {
      if (retried) throw new UnauthorizedException()
      return this.refresh(refreshToken, meta, true)
    }
    return this.tokensFor(session.user, session.id, token)
  }

  /**
   * Ends the session of this refresh token (no error if it is unknown or already ended); its
   * access tokens stop working at once.
   */
  async logout(refreshToken: string | undefined): Promise<void> {
    const parsed = refreshToken ? parseRefreshToken(refreshToken) : null
    if (!parsed) return
    const { count } = await this.prisma.session.updateMany({
      where: {
        id: parsed.sessionId,
        revokedAt: null,
        OR: [{ tokenHash: parsed.hash }, { prevTokenHash: parsed.hash }],
      },
      data: { revokedAt: new Date() },
    })
    // Only with the right refresh token: knowing a session id is not enough to end it
    if (count === 0) return
    await this.revoked.revoke(parsed.sessionId)
    this.closeSockets(sessionRoom(parsed.sessionId))
  }

  /** The signed-in user, with a temporary URL of the profile photo. */
  async me({ id }: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      omit: OMIT_SECRET,
    })
    if (!user || user.disabledAt) throw new UnauthorizedException()
    return {
      ...user,
      avatarUrl: user.avatarKey
        ? await this.files.readUrl(user.avatarKey)
        : null,
    }
  }

  /** Changes the name (`''` removes it) and / or the username; a taken username → 409. */
  async updateProfile(user: AuthUser, { name, username }: UpdateProfileDto) {
    try {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          ...(name !== undefined && { name: name || null }),
          ...(username !== undefined && { username }),
        },
      })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('This username is already taken')
      throw error
    }
    return this.me(user)
  }

  /** Presigned POST for a new profile photo, under the user's own `avatars/<id>/`. */
  createAvatarUpload({ id }: AuthUser, dto: CreateUploadDto) {
    return this.files.createUpload(dto, {
      prefix: `${AVATAR_PREFIX}${id}/`,
      maxBytes: AVATAR_MAX_BYTES,
      contentTypes: IMAGE_TYPES,
    })
  }

  /** Sets (a key from `createAvatarUpload`) or clears the photo; the old file is deleted. */
  async setAvatar(user: AuthUser, key: string | null) {
    const own = `${AVATAR_PREFIX}${user.id}/`
    if (key !== null && (!key.startsWith(own) || key.split('/').includes('..')))
      throw new BadRequestException('Not a photo you uploaded')
    const old = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { avatarKey: true },
    })
    await this.prisma.user.update({
      where: { id: user.id },
      data: { avatarKey: key },
    })
    // The row is what counts: a leftover file only costs storage
    if (old?.avatarKey && old.avatarKey !== key)
      await this.files.remove(old.avatarKey).catch((error: unknown) => {
        this.logger.warn(
          `Old avatar ${old.avatarKey} not deleted: ${String(error)}`,
        )
      })
    return this.me(user)
  }

  /** Changes the password and signs out every other device. */
  async changePassword(
    { id, sessionId }: AuthUser,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } })
    if (
      !user?.passwordHash ||
      !(await verifyPassword(currentPassword, user.passwordHash))
    )
      throw new BadRequestException('Current password is incorrect')
    const revokedAt = new Date()
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { passwordHash: await hashPassword(newPassword) },
      }),
      this.prisma.session.updateMany({
        where: { userId: id, id: { not: sessionId }, revokedAt: null },
        data: { revokedAt },
      }),
    ])
    // The sessions this call ended (found by its timestamp, so none created meanwhile is missed)
    const ended = await this.prisma.session.findMany({
      where: { userId: id, revokedAt },
      select: { id: true },
    })
    await this.revoked.revoke(...ended.map((session) => session.id))
    // Sockets authenticate only on connect: close them; this device reconnects with its valid token
    this.closeSockets(userRoom(id))
  }

  /** Closes the open sockets of a room (they authenticate only on connect); a failure is logged. */
  private closeSockets(room: string) {
    try {
      this.sockets?.of(SOCKET_NAMESPACE).in(room).disconnectSockets(true)
    } catch (error) {
      this.logger.warn(`Sockets of ${room} not closed: ${String(error)}`)
    }
  }

  /** Ends the session in the database and for its access tokens. */
  private async revoke(sessionId: string) {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    })
    await this.revoked.revoke(sessionId)
  }

  private async tokensFor(
    user: IssuedSession['user'],
    sessionId: string,
    refreshToken: string,
  ): Promise<IssuedSession> {
    const accessToken = await this.tokens.sign({
      id: user.id,
      sessionId,
      role: user.role,
    })
    return {
      user,
      accessToken,
      refreshToken,
      expiresIn: this.tokens.ttlSeconds,
    }
  }

  private refreshExpiry() {
    return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * DAY_MS)
  }

  private client({ ip, userAgent }: ClientMeta) {
    return { ip: ip?.slice(0, 45), userAgent: userAgent?.slice(0, 255) }
  }
}
