import { Injectable } from '@nestjs/common'

import { StudioStatus } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import { toDateKey } from '@repo/utils'

import type { AgendaItem } from '../agenda.js'

// What learners see (the api's LearnService uses the same filter)
const published = { status: StudioStatus.PUBLISHED }

/** Days without study after which Studio stops asking for a lesson a day. */
export const STUDIO_ACTIVE_DAYS = 7

/**
 * Studio in the planner (ADR 0039), for whoever studied in the last STUDIO_ACTIVE_DAYS days: one
 * lesson a day, pointing at the last lesson left half done, and the lessons due for review.
 */
@Injectable()
export class StudioAgendaSource {
  constructor(private readonly prisma: PrismaService) {}

  private readonly visible = { ...published, track: published }

  private since(now: Date) {
    return new Date(now.getTime() - STUDIO_ACTIVE_DAYS * 24 * 3600 * 1000)
  }

  async users(now: Date) {
    const rows = await this.prisma.studioProgress.findMany({
      where: { updatedAt: { gte: this.since(now) }, lesson: this.visible },
      distinct: ['userId'],
      select: { userId: true },
    })
    return rows.map((row) => row.userId)
  }

  async today(userId: string, now: Date): Promise<AgendaItem[]> {
    const [rows, due] = await Promise.all([
      this.prisma.studioProgress.findMany({
        where: {
          userId,
          updatedAt: { gte: this.since(now) },
          lesson: this.visible,
        },
        orderBy: { updatedAt: 'desc' },
        select: {
          completedAt: true,
          updatedAt: true,
          lesson: {
            select: {
              slug: true,
              title: true,
              track: { select: { slug: true } },
            },
          },
        },
      }),
      // Same filter as the api's LearnService review round
      this.prisma.studioProgress.count({
        where: {
          userId,
          reviewAt: { lte: now },
          lesson: { ...this.visible, questions: { some: {} } },
        },
      }),
    ])
    if (!rows.length) return []
    const today = toDateKey(now)
    const studied = rows.some(
      (row) =>
        toDateKey(row.updatedAt) === today ||
        (row.completedAt && toDateKey(row.completedAt) === today),
    )
    const open = rows.find((row) => !row.completedAt)?.lesson
    return [
      {
        app: 'studio',
        key: 'studio:lesson',
        title: studied
          ? 'Đã học Studio hôm nay'
          : open
            ? `Học tiếp: ${open.title}`
            : 'Học một bài Studio',
        short: '1 bài học',
        href: open
          ? `/studio/tracks/${open.track.slug}/${open.slug}`
          : '/studio',
        done: studied,
      },
      ...(due
        ? [
            {
              app: 'studio' as const,
              key: 'studio:review',
              title: `Ôn tập Studio: ${due} bài`,
              short: `${due} bài ôn`,
              href: '/studio/review',
              done: false,
            },
          ]
        : []),
    ]
  }
}
