import { queryOptions } from '@tanstack/react-query'

import type { User } from '@repo/types'
import {
  type DailyCount,
  type ListQuery,
  type Paginated,
  listQueryToSearchParams,
} from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** A row of GET /admin/users (never the password hash). */
export type AdminUser = Pick<
  User,
  | 'id'
  | 'email'
  | 'username'
  | 'name'
  | 'role'
  | 'disabledAt'
  | 'createdAt'
  | 'updatedAt'
> & { activeSessions: number }

export const JOB_STATES = [
  'waiting',
  'active',
  'delayed',
  'failed',
  'completed',
] as const
export type JobState = (typeof JOB_STATES)[number]

export interface QueueSummary {
  name: string
  paused: boolean
  counts: Record<JobState, number>
}

export interface QueueJob {
  id: string
  name: string
  data: unknown
  attemptsMade: number
  failedReason: string | null
  createdAt: string
  processedAt: string | null
  finishedAt: string | null
}

export interface ServiceStatus {
  service: 'api' | 'socket' | 'worker'
  up: boolean
  instances: {
    service: string
    instance: string
    startedAt: string
    at: string
  }[]
}

export interface ScheduleRow {
  name: string
  cron?: string
  timeZone?: string | null
  nextRunAt?: string | null
  lastRun: {
    at: string
    ok: boolean
    durationMs: number
    summary?: string
    error?: string
  } | null
}

export interface AdminSystem {
  services: ServiceStatus[]
  schedule: ScheduleRow[]
  checks: { database: 'up' | 'down'; redis: 'up' | 'down' }
}

export interface AdminDashboard {
  users: {
    total: number
    admins: number
    disabled: number
    newThisWeek: number
    activeToday: number
  }
  signups: DailyCount[]
  queues: QueueSummary[]
  services: ServiceStatus[]
  schedule: ScheduleRow[]
}

/** Invalidate `adminKeys.all` after any admin write. */
export const adminKeys = {
  all: ['admin'] as const,
  dashboard: () => [...adminKeys.all, 'dashboard'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  queues: () => [...adminKeys.all, 'queues'] as const,
  system: () => [...adminKeys.all, 'system'] as const,
}

const get = <T>(path: string) => apiFetch<T>(path, { cache: 'no-store' })

export const adminDashboardQueryOptions = () =>
  queryOptions({
    queryKey: adminKeys.dashboard(),
    queryFn: () => get<AdminDashboard>('/admin/dashboard'),
  })

export const adminUsersQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: [...adminKeys.users(), query],
    queryFn: () =>
      get<Paginated<AdminUser>>(
        `/admin/users?${listQueryToSearchParams(query)}`,
      ),
  })

export const adminQueuesQueryOptions = () =>
  queryOptions({
    queryKey: adminKeys.queues(),
    queryFn: () => get<QueueSummary[]>('/admin/queues'),
    refetchInterval: 10_000,
  })

export const adminQueueJobsQueryOptions = (name: string, state: JobState) =>
  queryOptions({
    queryKey: [...adminKeys.queues(), name, state],
    queryFn: () =>
      get<QueueJob[]>(
        `/admin/queues/${encodeURIComponent(name)}/jobs?state=${state}`,
      ),
  })

export const adminSystemQueryOptions = () =>
  queryOptions({
    queryKey: adminKeys.system(),
    queryFn: () => get<AdminSystem>('/admin/system'),
    refetchInterval: 15_000,
  })
