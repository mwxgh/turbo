import { Injectable } from '@nestjs/common'

import { AgendaService } from '@repo/agenda'
import { PrismaService } from '@repo/db/nest'
import {
  ACTIVITY_DAYS,
  addDaysToKey,
  dailyCounts,
  dayKeyOf,
  dayStreak,
  longestDayStreak,
  toDateKey,
  toDay,
} from '@repo/utils'

/** Days after today the "coming up" panel looks at. */
export const UPCOMING_DAYS = 7

/** Monday of the week (Monday–Sunday) of a day key. */
const mondayOf = (key: string) =>
  addDaysToKey(key, -((toDay(key).getUTCDay() + 6) % 7))

/** Everything the planner overview shows, in one request (ADR 0037). */
@Injectable()
export class PlannerDashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agenda: AgendaService,
  ) {}

  async dashboard(userId: string, now = new Date()) {
    const todayKey = toDateKey(now)
    const day = toDay(todayKey)
    const monday = mondayOf(todayKey)
    const notDone = { not: 'DONE' } as const
    const [week, overdue, upcoming, done, habits, entries, checkin, agenda] =
      await Promise.all([
        this.prisma.plannerTask.findMany({
          where: {
            userId,
            date: { gte: toDay(monday), lte: toDay(addDaysToKey(monday, 6)) },
          },
          orderBy: [
            { startMinute: { sort: 'asc', nulls: 'first' } },
            { position: 'asc' },
          ],
        }),
        this.prisma.plannerTask.findMany({
          where: { userId, status: notDone, date: { lt: day } },
          orderBy: [{ date: 'asc' }, { position: 'asc' }],
        }),
        this.prisma.plannerTask.findMany({
          where: {
            userId,
            status: notDone,
            date: {
              gt: day,
              lte: toDay(addDaysToKey(todayKey, UPCOMING_DAYS)),
            },
          },
          orderBy: [
            { date: 'asc' },
            { startMinute: { sort: 'asc', nulls: 'first' } },
          ],
          take: 5,
        }),
        this.prisma.plannerTask.findMany({
          where: { userId, completedAt: { not: null } },
          select: { completedAt: true },
        }),
        this.prisma.plannerHabit.findMany({
          where: { userId },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            color: true,
            checks: { select: { date: true } },
          },
        }),
        this.prisma.plannerJournalEntry.findMany({
          where: { userId },
          orderBy: { createdAt: 'asc' },
          select: { date: true, mood: true },
        }),
        // Today's check-in: the last entry about today
        this.prisma.plannerJournalEntry.findFirst({
          where: { userId, date: day },
          orderBy: { createdAt: 'desc' },
        }),
        this.agenda.today(userId, now),
      ])

    const doneDates = done.map((t) => t.completedAt!)
    const habitDays = habits.map(
      (h) => new Set(h.checks.map((c) => dayKeyOf(c.date))),
    )
    // A day counts for the streak with a task done, a habit ticked or a journal entry
    const active = new Set([
      ...doneDates.map((d) => toDateKey(d)),
      ...habitDays.flatMap((days) => [...days]),
      ...entries.map((e) => dayKeyOf(e.date)),
    ])
    // The last mood written about each day
    const moodOf = new Map(
      entries
        .filter((e) => e.mood)
        .map((e) => [dayKeyOf(e.date), e.mood] as const),
    )
    const today = week.filter((t) => t.date && dayKeyOf(t.date) === todayKey)

    return {
      today: todayKey,
      stats: {
        tasksToday: {
          done: today.filter((t) => t.status === 'DONE').length,
          total: today.length,
        },
        overdue: overdue.length,
        habitsToday: {
          done: habitDays.filter((days) => days.has(todayKey)).length,
          total: habits.length,
        },
        streak: {
          current: dayStreak(active, now),
          best: longestDayStreak(active),
        },
      },
      /** Tasks done per day, the last ACTIVITY_DAYS days, today last */
      activity: dailyCounts(doneDates, ACTIVITY_DAYS, now),
      /** Monday to Sunday of this week */
      week: Array.from({ length: 7 }, (_, i) => {
        const date = addDaysToKey(monday, i)
        const tasks = week.filter((t) => t.date && dayKeyOf(t.date) === date)
        return {
          date,
          total: tasks.length,
          done: tasks.filter((t) => t.status === 'DONE').length,
          active: active.has(date),
          mood: moodOf.get(date) ?? null,
        }
      }),
      tasks: today,
      /** Unfinished tasks dated before today, oldest first */
      overdue,
      upcoming,
      habits: habits.map(({ id, name, color }, i) => ({
        id,
        name,
        color,
        doneToday: habitDays[i]!.has(todayKey),
        streak: dayStreak(habitDays[i]!, now),
      })),
      checkin,
      /** Today in every app (ADR 0039), the planner's own tasks and habits first */
      agenda,
    }
  }
}
