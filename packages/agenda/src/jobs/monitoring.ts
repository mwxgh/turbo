/**
 * What the worker reports about its cron jobs and the admin reads (ADR 0041). Redis keys, under
 * the app's keyPrefix.
 */
export const SCHEDULE_KEYS = {
  /** JSON `ScheduledJobInfo[]`, refreshed by the worker every 30 s (expires when it stops) */
  jobs: 'schedule:jobs',
  /** Hash: job name → JSON `JobRunRecord` of its last run */
  lastRuns: 'schedule:last-runs',
} as const

/** A cron job the worker has scheduled. */
export interface ScheduledJobInfo {
  /** `<app>.<what>`, as given to `JobRunner.run` and `@Cron({ name })` */
  name: string
  /** Cron expression, e.g. `30 7 * * *` */
  cron: string
  timeZone: string | null
  nextRunAt: string | null
}

/** How the last run of a job went. */
export interface JobRunRecord {
  at: string
  ok: boolean
  durationMs: number
  summary?: string
  error?: string
}
