import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'

import { NotificationKind } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import {
  DEFAULT_TIME_ZONE,
  addDaysToKey,
  dayRange,
  toDateKey,
} from '@repo/utils'

import { NotificationsService } from './notifications.service'

/**
 * The daily nudges, Vietnam time: at 07:30 the planner tasks of today; at 19:00 Lingo cards due
 * today and a Studio streak that ends tonight. Dedupe keys hold the day, so a second instance or
 * a re-run sends nothing new.
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name)

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 19 * * *', { timeZone: DEFAULT_TIME_ZONE })
  async daily() {
    const sent = await this.send().catch((error: unknown) => {
      this.logger.error(error)
      return null
    })
    if (sent) this.logger.log(`Study reminders: ${JSON.stringify(sent)}`)
  }

  async send(now = new Date()) {
    const today = toDateKey(now)
    const { end } = dayRange(now)
    const yesterday = dayRange(new Date(now.getTime() - 24 * 3600 * 1000))

    const [due, studio] = await Promise.all([
      this.prisma.lingoCardState.groupBy({
        by: ['userId'],
        where: { due: { lte: end } },
        _count: { _all: true },
      }),
      this.prisma.studioProgress.findMany({
        where: { updatedAt: { gte: yesterday.start } },
        select: { userId: true, updatedAt: true },
      }),
    ])

    let lingo = 0
    for (const row of due) {
      lingo += (
        await this.notifications.notify([row.userId], {
          kind: NotificationKind.STUDY_REMINDER,
          title: `${row._count._all} thẻ từ vựng cần ôn hôm nay`,
          body: 'Ôn vài phút để không quên từ đã học.',
          href: '/lingo/review',
          dedupeKey: `reminder:lingo:${today}`,
        })
      ).length
    }

    // Studied yesterday, not yet today: the streak ends at midnight
    const daysOf = new Map<string, Set<string>>()
    for (const { userId, updatedAt } of studio) {
      const days = daysOf.get(userId) ?? new Set<string>()
      days.add(toDateKey(updatedAt))
      daysOf.set(userId, days)
    }
    const atRisk = [...daysOf]
      .filter(
        ([, days]) => days.has(addDaysToKey(today, -1)) && !days.has(today),
      )
      .map(([userId]) => userId)
    const streak = (
      await this.notifications.notify(atRisk, {
        kind: NotificationKind.STUDY_REMINDER,
        title: 'Giữ chuỗi ngày học Studio',
        body: 'Học một bài trước nửa đêm để chuỗi ngày học không bị đứt.',
        href: '/studio',
        dedupeKey: `reminder:studio:${today}`,
      })
    ).length

    return { lingo, studio: streak }
  }

  @Cron('30 7 * * *', { timeZone: DEFAULT_TIME_ZONE })
  async morning() {
    const sent = await this.sendPlanner().catch((error: unknown) => {
      this.logger.error(error)
      return null
    })
    if (sent !== null) this.logger.log(`Planner reminders: ${sent}`)
  }

  /** "N việc hôm nay" to everyone with planner tasks of today not done yet; how many were sent. */
  async sendPlanner(now = new Date()) {
    const today = toDateKey(now)
    const open = await this.prisma.plannerTask.groupBy({
      by: ['userId'],
      where: { date: new Date(`${today}T00:00:00Z`), status: { not: 'DONE' } },
      _count: { _all: true },
    })
    let sent = 0
    for (const row of open) {
      sent += (
        await this.notifications.notify([row.userId], {
          kind: NotificationKind.PLANNER_REMINDER,
          title: `${row._count._all} việc hôm nay`,
          body: 'Xem kế hoạch hôm nay trong Planner.',
          href: '/planner',
          dedupeKey: `reminder:planner:${today}`,
        })
      ).length
    }
    return sent
  }
}
