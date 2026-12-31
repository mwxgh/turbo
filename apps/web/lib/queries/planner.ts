import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'

import type {
  PlannerActivity,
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
import { ACTIVITY_PAGE_SIZE } from '@/lib/planner-activity'

/** Query keys: invalidate `plannerKeys.all` after any planner write (the dashboard reads them all). */
export const plannerKeys = {
  all: ['planner'] as const,
  /** Every task range (Today, the calendar; patched optimistically) */
  ranges: () => [...plannerKeys.all, 'range'] as const,
  range: (range: { from: string; to: string }) =>
    [...plannerKeys.ranges(), range.from, range.to] as const,
  /** Every page of the task table (`/planner/all`, the palette's search) */
  lists: () => [...plannerKeys.all, 'list'] as const,
  activity: () => [...plannerKeys.all, 'activity'] as const,
  agenda: () => [...plannerKeys.all, 'agenda'] as const,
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

/** GET /planner/tasks/board: every open task plus the ones done lately (a range key, so moves patch it). */
export const plannerBoardQueryOptions = () =>
  queryOptions({
    queryKey: [...plannerKeys.ranges(), 'board'] as const,
    queryFn: () => get<PlannerTask[]>('/planner/tasks/board'),
  })

/** One thing to do today in one app (`AgendaItem` of @repo/agenda, ADR 0039). */
export interface AgendaItem {
  app: 'planner' | 'lingo' | 'studio'
  key: string
  title: string
  short: string
  href: string
  done: boolean
  progress?: { done: number; total: number }
}

/** GET /planner/agenda: today in every app, for the launcher. */
export const plannerAgendaQueryOptions = () =>
  queryOptions({
    queryKey: plannerKeys.agenda(),
    queryFn: () => get<AgendaItem[]>('/planner/agenda'),
    // Lingo / Studio writes do not invalidate it: always ask again when shown
    staleTime: 0,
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
  /** Unfinished tasks dated before today, oldest first */
  overdue: PlannerTask[]
  upcoming: PlannerTask[]
  habits: (Pick<PlannerHabit, 'id' | 'name' | 'color'> & {
    doneToday: boolean
    streak: number
  })[]
  checkin: PlannerJournalEntry | null
  agenda: AgendaItem[]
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

/** One page of GET /planner/tasks/list – the task table and the palette's search share it. */
export const plannerTaskListQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: [...plannerKeys.lists(), query],
    queryFn: () =>
      get<Paginated<PlannerTask>>(
        `/planner/tasks/list?${listQueryToSearchParams(query)}`,
      ),
  })

/** The change log, newest first, `ACTIVITY_PAGE_SIZE` entries a page ("Xem thêm" loads the next). */
export const plannerActivityQueryOptions = () =>
  infiniteQueryOptions({
    queryKey: plannerKeys.activity(),
    queryFn: ({ pageParam }) =>
      get<Paginated<PlannerActivity>>(
        `/planner/activity?${listQueryToSearchParams({ page: pageParam, pageSize: ACTIVITY_PAGE_SIZE })}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
  })
