import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common'

import { SOCKET_EMITTER } from '@repo/agenda/notifications'
import { type Prisma, type Role, toPrismaListArgs } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import type { SocketEmitter } from '@repo/infra/redis/socket-emitter'
import { RevokedSessions } from '@repo/nest-common/auth'
import {
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  userRoom,
} from '@repo/socket-events'
import { type ListQuery, paginated } from '@repo/utils'

import { adminUserListSpec } from './admin-users.list-spec'

/** Accounts for the admin (ADR 0041): roles, sign-in lock, sessions. */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly revoked: RevokedSessions,
    // Global via NotificationsCoreModule; absent only in tests that leave it out
    @Optional()
    @Inject(SOCKET_EMITTER)
    private readonly sockets?: SocketEmitter<ServerToClientEvents>,
  ) {}

  async list(query: ListQuery, now = new Date()) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.UserWhereInput,
      Prisma.UserOrderByWithRelationInput
    >(adminUserListSpec, query)
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        ...args,
        omit: { passwordHash: true },
        include: {
          _count: {
            select: {
              sessions: { where: { revokedAt: null, expiresAt: { gt: now } } },
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ])
    const items = rows.map(({ _count, ...user }) => ({
      ...user,
      activeSessions: _count.sessions,
    }))
    return paginated(items, total, query)
  }

  /** An admin never changes or locks their own account (no locking oneself out). */
  private notSelf(actorId: string, id: string) {
    if (actorId === id)
      throw new BadRequestException('You cannot change your own account here')
  }

  /**
   * Access tokens carry the role, so taking ADMIN away also ends the user's sessions: otherwise
   * their current token keeps admin rights until it expires. A promotion waits for the next refresh.
   */
  async setRole(actorId: string, id: string, role: Role) {
    this.notSelf(actorId, id)
    const before = await this.prisma.$transaction(async (tx) => {
      if (role !== 'ADMIN') await this.keepAnAdmin(tx, id)
      const user = await tx.user.findUniqueOrThrow({
        where: { id },
        select: { role: true },
      })
      await tx.user.update({ where: { id }, data: { role } })
      return user
    })
    if (before.role === 'ADMIN' && role !== 'ADMIN')
      await this.revokeSessions(id)
  }

  /** Blocks sign-in and refresh, and ends every session at once (access tokens too). */
  async disable(actorId: string, id: string) {
    this.notSelf(actorId, id)
    await this.prisma.$transaction(async (tx) => {
      await this.keepAnAdmin(tx, id)
      await tx.user.update({
        where: { id },
        data: { disabledAt: new Date() },
      })
    })
    return this.revokeSessions(id)
  }

  /**
   * Refuses to demote or lock the last active admin. Locks the active admin rows until commit, so
   * two admins demoting each other at once cannot both succeed.
   */
  private async keepAnAdmin(tx: Prisma.TransactionClient, id: string) {
    const admins = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE role = 'ADMIN' AND disabled_at IS NULL FOR UPDATE`
    if (admins.length <= 1 && admins.some((a) => a.id === id))
      throw new BadRequestException('The platform needs at least one admin')
  }

  async enable(id: string) {
    await this.prisma.user.update({ where: { id }, data: { disabledAt: null } })
  }

  /**
   * Signs the user out everywhere: refresh tokens die now, access tokens at their next check, open
   * sockets are closed (they authenticate only on connect; a reconnect then fails).
   */
  async revokeSessions(id: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId: id, revokedAt: null },
      select: { id: true },
    })
    const ids = sessions.map((session) => session.id)
    if (ids.length) {
      await this.prisma.session.updateMany({
        where: { id: { in: ids } },
        data: { revokedAt: new Date() },
      })
      await this.revoked.revoke(...ids)
    }
    this.disconnectSockets(id)
    return { revoked: ids.length }
  }

  /** Through the socket app's Redis channel; best effort, the sessions are already revoked. */
  private disconnectSockets(userId: string) {
    try {
      this.sockets
        ?.of(SOCKET_NAMESPACE)
        .in(userRoom(userId))
        .disconnectSockets(true)
    } catch (error) {
      this.logger.warn(`Sockets of ${userId} not closed: ${String(error)}`)
    }
  }
}
