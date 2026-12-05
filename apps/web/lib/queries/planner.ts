import { queryOptions } from '@tanstack/react-query'

import type {
  PlannerHabit,
  PlannerJournalEntry,
  PlannerMood,
  PlannerNote,
  PlannerTask,
} from '@repo/types'
import {
  type DailyCount,
  type ListQuery,
  type Paginated,
  listQueryToSearchParams,
} from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** Query keys: invalidate `plannerKeys.all` after any planner write (the dashboard reads them all). */
export const plannerKeys = {
  all: ['planner'] as const,
  /** Every task range (the calendar / board caches, patched optimistically) */
  ranges: () => [...plannerKeys.all, 'range'] as const,
  range: (range: { from: string; to: string }) =>
    [...plannerKeys.ranges(), range.from, range.to] as const,
  dashboard: () => [...plannerKeys.all, 'dashboard'] as const,
  habits: () => [...plannerKeys.all, 'habits'] as const,
  journal: (query: ListQuery) =>
    [...plannerKeys.all, 'journal', query] as const,
  notes: (query: ListQuery) => [...plannerKeys.all, 'notes', query] as const,
}

const get = <T>(path: string) => apiFetch<T>(path, { cache: 'no-store' })

/** Tasks dated in [from, to] plus the backlog – every planner view and the page prefetch share it. */
export const plannerTasksQueryOptions = (range: { from: string; to: string }) =>
  queryOptions({
    queryKey: plannerKeys.range(range),
    queryFn: () =>
      get<PlannerTask[]>(`/planner/tasks?${new URLSearchParams(range)}`),
  })

/** GET /planner/dashboard (apps/api/src/planner/dashboard.service.ts). */
export interface PlannerDashboard {
  today: string
  stats: {
    tasksToday: { done: number; total: number }
    overdue: number
    habitsToday: { done: number; total: number }
    streak: { current: number; best: number }
  }
  activity: DailyCount[]
  week: {
    date: string
    total: number
    done: number
    active: boolean
    mood: PlannerMood | null
  }[]
  tasks: PlannerTask[]
  upcoming: PlannerTask[]
  habits: (Pick<PlannerHabit, 'id' | 'name' | 'color'> & {
    doneToday: boolean
    streak: number
  })[]
  checkin: PlannerJournalEntry | null
  pinnedNotes: PlannerNote[]
}

export const plannerDashboardQueryOptions = () =>
  queryOptions({
    queryKey: plannerKeys.dashboard(),
    queryFn: () => get<PlannerDashboard>('/planner/dashboard'),
  })

/** GET /planner/habits row: the habit, its done days (`yyyy-MM-dd`, ascending) and streaks. */
export type HabitWithDays = PlannerHabit & {
  days: string[]
  streak: { current: number; best: number }
}

export const plannerHabitsQueryOptions = () =>
  queryOptions({
    queryKey: plannerKeys.habits(),
    queryFn: () => get<HabitWithDays[]>('/planner/habits'),
  })

export const plannerJournalQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: plannerKeys.journal(query),
    queryFn: () =>
      get<Paginated<PlannerJournalEntry>>(
        `/planner/journal?${listQueryToSearchParams(query)}`,
      ),
  })

export const plannerNotesQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: plannerKeys.notes(query),
    queryFn: () =>
      get<Paginated<PlannerNote>>(
        `/planner/notes?${listQueryToSearchParams(query)}`,
      ),
  })
