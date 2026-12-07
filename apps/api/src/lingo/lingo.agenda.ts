import { Injectable } from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { dayRange } from '@repo/utils'

import type { AgendaItem } from '../planner/agenda'

/** Lingo in the planner (ADR 0039): the vocabulary cards due today (FSRS), of every exam. */
@Injectable()
export class LingoAgendaSource {
  constructor(private readonly prisma: PrismaService) {}

  async users(now: Date) {
    const rows = await this.prisma.lingoCardState.groupBy({
      by: ['userId'],
      where: { due: { lte: dayRange(now).end } },
    })
    return rows.map((row) => row.userId)
  }

  /** Done once nothing is due before midnight and some cards were reviewed today. */
  async today(userId: string, now: Date): Promise<AgendaItem[]> {
    const { start, end } = dayRange(now)
    const [due, reviewed] = await Promise.all([
      this.prisma.lingoCardState.count({
        where: { userId, due: { lte: end } },
      }),
      this.prisma.lingoCardState.count({
        where: { userId, lastReview: { gte: start } },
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
