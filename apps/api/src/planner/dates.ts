import { toDateKey } from '@repo/utils'

/** `yyyy-MM-dd…` → the calendar day as a UTC-midnight Date (what Prisma stores in a `@db.Date`). */
export const toDay = (value: string) =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`)

/** A `@db.Date` value → its `yyyy-MM-dd`. */
export const dayKeyOf = (date: Date) => date.toISOString().slice(0, 10)

/** Today (Vietnam time) as a `@db.Date` value. */
export const today = (now = new Date()) => toDay(toDateKey(now))
