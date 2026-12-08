import { toDateKey } from '@repo/utils'

/** Today (Vietnam time) as a `@db.Date` value: the calendar day at UTC midnight. */
export const today = (now = new Date()) =>
  new Date(`${toDateKey(now)}T00:00:00Z`)
