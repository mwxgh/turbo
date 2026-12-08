import { BadRequestException, Injectable } from '@nestjs/common'

import { type Prisma, type Role, toPrismaListArgs } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import { RevokedSessions } from '@repo/nest-common/auth'
import { type ListQuery, paginated } from '@repo/utils'

import { adminUserListSpec } from './admin-users.list-spec'

/** Accounts for the admin (ADR 0041): roles, sign-in lock, sessions. */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly revoked: RevokedSessions,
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

  async setRole(actorId: string, id: string, role: Role) {
    this.notSelf(actorId, id)
    await this.prisma.user.update({ where: { id }, data: { role } })
  }

  /** Blocks sign-in and refresh, and ends every session at once (access tokens too). */
  async disable(actorId: string, id: string) {
    this.notSelf(actorId, id)
    await this.prisma.user.update({
      where: { id },
      data: { disabledAt: new Date() },
    })
    return this.revokeSessions(id)
  }

  async enable(id: string) {
    await this.prisma.user.update({ where: { id }, data: { disabledAt: null } })
  }

  /** Signs the user out everywhere: refresh tokens die now, access tokens at their next check. */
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
    return { revoked: ids.length }
  }
}
