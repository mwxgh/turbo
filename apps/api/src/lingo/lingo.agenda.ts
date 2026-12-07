import { Injectable } from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { dayRange } from '@repo/utils'

import type { AgendaItem } from '../planner/agenda'

/** Lingo in the planner (ADR 0039): the vocabulary cards due for review (FSRS), of every exam. */
@Injectable()
export class LingoAgendaSource {
  constructor(private readonly prisma: PrismaService) {}

  async users(now: Date) {
    const rows = await this.prisma.lingoCardState.groupBy({
      by: ['userId'],
      where: { due: { lte: now } },
    })
    return rows.map((row) => row.userId)
  }

  /**
   * The cards due by now, as the review page serves them (`VocabService.queue`). Done once none
   * is left and some were reviewed today; a card reviewed today and due again counts once, as due.
   */
  async today(userId: string, now: Date): Promise<AgendaItem[]> {
    const { start } = dayRange(now)
    const [due, reviewed] = await Promise.all([
      this.prisma.lingoCardState.count({
        where: { userId, due: { lte: now } },
      }),
      this.prisma.lingoCardState.count({
        where: { userId, lastReview: { gte: start }, due: { gt: now } },
      }),
    ])
    if (!due && !reviewed) return []
    return [
      {
        app: 'lingo',
        key: 'lingo:review',
        title: due
          ? `${due} thẻ từ vựng cần ôn`
          : `Đã ôn ${reviewed} thẻ từ vựng`,
        short: `${due || reviewed} thẻ`,
        href: '/lingo/review',
        done: due === 0,
        progress: { done: reviewed, total: reviewed + due },
      },
    ]
  }
}
