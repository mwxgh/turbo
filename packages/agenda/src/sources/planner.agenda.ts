import { Injectable } from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { today } from '@repo/utils'

import type { AgendaItem } from '../agenda.js'

/** The planner's own part of the day (ADR 0039): today's tasks and habits. */
@Injectable()
export class PlannerAgendaSource {
  constructor(private readonly prisma: PrismaService) {}

  async users(now: Date) {
    const [tasks, habits] = await Promise.all([
      this.prisma.plannerTask.groupBy({
        by: ['userId'],
        where: { date: today(now), status: { not: 'DONE' } },
      }),
      this.prisma.plannerHabit.groupBy({ by: ['userId'] }),
    ])
    return [...tasks, ...habits].map((row) => row.userId)
  }

  async today(userId: string, now: Date): Promise<AgendaItem[]> {
    const day = today(now)
    const [tasks, done, habits, ticked] = await Promise.all([
      this.prisma.plannerTask.count({ where: { userId, date: day } }),
      this.prisma.plannerTask.count({
        where: { userId, date: day, status: 'DONE' },
      }),
      this.prisma.plannerHabit.count({ where: { userId } }),
      this.prisma.plannerHabitCheck.count({
        where: { habit: { userId }, date: day },
      }),
    ])
    const items: AgendaItem[] = []
    if (tasks)
      items.push({
        app: 'planner',
        key: 'planner:tasks',
        title:
          done === tasks
            ? 'Xong hết việc hôm nay'
            : `${tasks - done} việc hôm nay`,
        short: `${tasks - done} việc`,
        href: '/planner/tasks',
        done: done === tasks,
        progress: { done, total: tasks },
      })
    if (habits)
      items.push({
        app: 'planner',
        key: 'planner:habits',
        title:
          ticked >= habits
            ? 'Đã tích đủ thói quen'
            : `${habits - ticked} thói quen chưa tích`,
        short: `${habits - ticked} thói quen`,
        href: '/planner/habits',
        done: ticked >= habits,
        progress: { done: ticked, total: habits },
      })
    return items
  }
}
