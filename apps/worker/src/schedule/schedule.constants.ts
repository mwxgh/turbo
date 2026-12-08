import { DEFAULT_TIME_ZONE } from '@repo/utils'

/** Cron options for a job set in Vietnam time: `@Cron('30 7 * * *', VIETNAM_TIME)`. */
export const VIETNAM_TIME = { timeZone: DEFAULT_TIME_ZONE } as const
