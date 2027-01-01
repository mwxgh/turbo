import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common'

import {
  type Notification,
  NotificationKind,
  type Prisma,
  toPrismaListArgs,
} from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import type { SocketEmitter } from '@repo/infra/redis/socket-emitter'
import {
  type NotificationPayload,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  userRoom,
} from '@repo/socket-events'
import { type ListQuery, paginated } from '@repo/utils'

import { JobsService } from '../jobs/jobs.service.js'
import { notificationListSpec } from './notifications.list-spec.js'

/** Injection token of the Socket.IO Redis emitter (NotificationsCoreModule). */
export const SOCKET_EMITTER = Symbol('SOCKET_EMITTER')

export interface NotificationInput {
  kind: NotificationKind
  title: string
  body?: string
  /** App path opened on click */
  href?: string
  /** Same key for the same user: stored once (a re-run or a second publish sends nothing) */
  dedupeKey?: string
}

const toPayload = (n: Notification): NotificationPayload => ({
  id: n.id,
  kind: n.kind,
  title: n.title,
  body: n.body,
  href: n.href,
  readAt: n.readAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
})

/** Stores notifications and pushes new ones to the user's open tabs (docs/product/notifications.md). */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name)

  constructor(
    private readonly prisma: PrismaService,
    // Absent in scripts (content-import): rows are stored, the bell shows them on next load
    @Optional()
    @Inject(SOCKET_EMITTER)
    private readonly emitter?: SocketEmitter<ServerToClientEvents>,
    // Present in the api (JobsModule): broadcasts go to the worker. Absent in the worker and scripts
    @Optional() private readonly jobs?: JobsService,
  ) {}

  /** One notification per user; returns the ones stored (dedupe keys already used are skipped). */
  async notify(userIds: string[], input: NotificationInput) {
    if (!userIds.length) return []
    const { body = '', href, dedupeKey, kind, title } = input
    const created = await this.prisma.notification.createManyAndReturn({
      data: userIds.map((userId) => ({
        userId,
        kind,
        title: title.slice(0, 200),
        body: body.slice(0, 1000),
        href,
        dedupeKey,
      })),
      skipDuplicates: true,
    })
    for (const row of created) {
      try {
        this.emitter
          ?.of(SOCKET_NAMESPACE)
          .to(userRoom(row.userId))
          .emit('notification:new', toPayload(row))
      } catch (error) {
        // Realtime is best effort: the row is stored either way
        this.logger.warn(`Socket emit failed: ${String(error)}`)
      }
    }
    return created
  }

  /** The same notification for every user, now (the worker runs this for `broadcast`). */
  async notifyAll(input: NotificationInput) {
    const users = await this.prisma.user.findMany({ select: { id: true } })
    return this.notify(
      users.map((u) => u.id),
      input,
    )
  }

  /**
   * The same notification for every user, in the background when the app has a queue (job
   * `notifications.broadcast`, run by the worker; retried, the dedupe key keeps it once), else now.
   */
  async broadcast(
    input: NotificationInput,
  ): Promise<{ queued: true } | { queued: false; sent: number }> {
    if (this.jobs) {
      // Same dedupe key, one job: editing a published lesson again does not queue another run
      await this.jobs.add(
        'notifications.broadcast',
        input,
        input.dedupeKey
          ? { jobId: `broadcast-${input.dedupeKey.replaceAll(':', '-')}` }
          : undefined,
      )
      return { queued: true }
    }
    return { queued: false, sent: (await this.notifyAll(input)).length }
  }

  /**
   * New content for learners, sent once per piece of content (`key`, e.g. `lingo-test:<id>`).
   * Called after the publish is saved, so a failure is logged instead of failing the request.
   */
  async contentPublished(
    key: string,
    input: Omit<NotificationInput, 'kind'>,
  ): Promise<void> {
    await this.broadcast({
      ...input,
      kind: NotificationKind.CONTENT_PUBLISHED,
      dedupeKey: `published:${key}`,
    }).catch((error: unknown) =>
      this.logger.error(`Content ${key} not announced: ${String(error)}`),
    )
  }

  async list(userId: string, query: ListQuery) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.NotificationWhereInput,
      Prisma.NotificationOrderByWithRelationInput
    >(notificationListSpec, query)
    const scoped = { ...where, userId }
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: scoped,
        ...args,
        omit: { userId: true, dedupeKey: true },
      }),
      this.prisma.notification.count({ where: scoped }),
    ])
    return paginated(items, total, query)
  }

  async unreadCount(userId: string) {
    return {
      count: await this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    }
  }

  async markRead(userId: string, id: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    })
    if (!count) {
      const exists = await this.prisma.notification.count({
        where: { id, userId },
      })
      if (!exists) throw new NotFoundException('Notification not found')
    }
  }

  async markAllRead(userId: string) {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    })
    return { updated: count }
  }
}
