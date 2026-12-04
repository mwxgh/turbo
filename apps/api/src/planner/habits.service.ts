import { BadRequestException, Injectable } from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { dayStreak, longestDayStreak, toDateKey } from '@repo/utils'

import { dayKeyOf, toDay } from './dates'
import type {
  CreatePlannerHabitDto,
  UpdatePlannerHabitDto,
} from './dto/planner-habit.dto'

/** The user's habits and the days they were done. */
@Injectable()
export class HabitsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Every habit, oldest first, with all its done days (`yyyy-MM-dd`, ascending) and streaks. */
  async list(userId: string, now = new Date()) {
    const habits = await this.prisma.plannerHabit.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: { checks: { select: { date: true }, orderBy: { date: 'asc' } } },
    })
    return habits.map(({ checks, ...habit }) => {
      const days = checks.map((c) => dayKeyOf(c.date))
      const set = new Set(days)
      return {
        ...habit,
        days,
        streak: { current: dayStreak(set, now), best: longestDayStreak(set) },
      }
    })
  }

  create(userId: string, data: CreatePlannerHabitDto) {
    return this.prisma.plannerHabit.create({ data: { ...data, userId } })
  }

  /** Another user's id is a 404 (P2025), like a missing one. */
  update(userId: string, id: string, data: UpdatePlannerHabitDto) {
    return this.prisma.plannerHabit.update({ where: { id, userId }, data })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.plannerHabit.delete({ where: { id, userId } })
  }

  /** Marks the habit done on `date`; ticking twice is a no-op. Future days are refused. */
  async check(userId: string, id: string, date: string, now = new Date()) {
    if (date.slice(0, 10) > toDateKey(now))
      throw new BadRequestException('Cannot tick a day that has not come yet')
    await this.prisma.plannerHabit.findUniqueOrThrow({
      where: { id, userId },
      select: { id: true },
    })
    await this.prisma.plannerHabitCheck.createMany({
      data: [{ habitId: id, date: toDay(date) }],
      skipDuplicates: true,
    })
  }

  /** Clears the day; clearing a day that was not done is a no-op. */
  async uncheck(userId: string, id: string, date: string): Promise<void> {
    await this.prisma.plannerHabitCheck.deleteMany({
      where: { habitId: id, date: toDay(date), habit: { userId } },
    })
  }
}
