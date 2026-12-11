import { TZDate, tz } from '@date-fns/tz'
import {
  endOfDay,
  format,
  formatDistance,
  isValid,
  parse,
  parseISO,
  startOfDay,
} from 'date-fns'
import { vi } from 'date-fns/locale'

/** Business time zone: calendar days and displayed times use it unless told otherwise. */
export const DEFAULT_TIME_ZONE = 'Asia/Ho_Chi_Minh'

export const DATE_FORMAT = 'dd/MM/yyyy'
export const DATETIME_FORMAT = 'dd/MM/yyyy HH:mm'
export const ISO_DATE_FORMAT = 'yyyy-MM-dd'

/** Anything that describes an instant: `Date`, ISO string or epoch milliseconds. */
export type DateInput = Date | string | number

/** Convert to a `Date`; throws `RangeError` for invalid input. */
export function toDate(input: DateInput): Date {
  const date =
    typeof input === 'string'
      ? parseISO(input)
      : new Date(input instanceof Date ? input.getTime() : input)
  if (!isValid(date)) throw new RangeError(`Invalid date: ${String(input)}`)
  return date
}

export function isValidDate(input: unknown): boolean {
  if (
    !(input instanceof Date) &&
    typeof input !== 'string' &&
    typeof input !== 'number'
  ) {
    return false
  }
  try {
    toDate(input)
    return true
  } catch {
    return false
  }
}

/** Format in a time zone (date-fns pattern, Vietnamese locale). */
export function formatDate(
  input: DateInput,
  pattern: string = DATE_FORMAT,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return format(toDate(input), pattern, { in: tz(timeZone), locale: vi })
}

export function formatDateTime(
  input: DateInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return formatDate(input, DATETIME_FORMAT, timeZone)
}

/** Calendar day in a time zone as `yyyy-MM-dd` (stable key for grouping by day). */
export function toDateKey(
  input: DateInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  return formatDate(input, ISO_DATE_FORMAT, timeZone)
}

/** `yyyy-MM-dd…` → the calendar day as a UTC-midnight Date (what Prisma stores in a `@db.Date`). */
export const toDay = (value: string) =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`)

/** A `@db.Date` value → its `yyyy-MM-dd`. */
export const dayKeyOf = (date: Date) => date.toISOString().slice(0, 10)

/** Today (Vietnam time) as a `@db.Date` value. */
export const today = (now: Date = new Date()) => toDay(toDateKey(now))

/** Parse a wall-clock string (e.g. from a form) entered in a time zone; throws if invalid. */
export function parseDate(
  value: string,
  pattern: string = DATE_FORMAT,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  const date = parse(value, pattern, TZDate.tz(timeZone), { in: tz(timeZone) })
  if (!isValid(date))
    throw new RangeError(`Invalid date "${value}" for ${pattern}`)
  return new Date(date.getTime())
}

/**
 * First and last instant of the input's calendar day in a time zone, e.g. for
 * DB queries: `where: { createdAt: { gte: start, lte: end } }`.
 */
export function dayRange(
  input: DateInput,
  timeZone: string = DEFAULT_TIME_ZONE,
): { start: Date; end: Date } {
  const date = toDate(input)
  return {
    start: new Date(startOfDay(date, { in: tz(timeZone) }).getTime()),
    end: new Date(endOfDay(date, { in: tz(timeZone) }).getTime()),
  }
}

/** Relative time in Vietnamese, e.g. "5 phút trước". */
export function fromNow(input: DateInput, now: DateInput = new Date()): string {
  return formatDistance(toDate(input), toDate(now), {
    addSuffix: true,
    locale: vi,
  })
}

const DAY_MS = 24 * 60 * 60 * 1000

/** Whole calendar days from day key `from` to day key `to` (`yyyy-MM-dd`); negative if before. */
export function daysBetween(from: string, to: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number)
    return Date.UTC(y!, m! - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / DAY_MS)
}

/** The day key `n` calendar days after `key` (`yyyy-MM-dd`); `n` may be negative. */
export function addDaysToKey(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10)
}

/**
 * Consecutive days in `days` (day keys) ending today, or ending yesterday so a streak survives
 * until today ends.
 */
export function dayStreak(
  days: ReadonlySet<string>,
  now: DateInput = new Date(),
  timeZone: string = DEFAULT_TIME_ZONE,
): number {
  let cursor = toDateKey(now, timeZone)
  if (!days.has(cursor)) cursor = addDaysToKey(cursor, -1)
  let count = 0
  while (days.has(cursor)) {
    count++
    cursor = addDaysToKey(cursor, -1)
  }
  return count
}

/** Longest run of consecutive days in `days` (day keys). */
export function longestDayStreak(days: Iterable<string>): number {
  const sorted = [...new Set(days)].sort()
  let best = 0
  let run = 0
  sorted.forEach((key, i) => {
    run = i > 0 && daysBetween(sorted[i - 1]!, key) === 1 ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
}

/** A count for one calendar day (`yyyy-MM-dd`). */
export interface DailyCount {
  date: string
  count: number
}

/** Days of a dashboard activity chart, ending today. */
export const ACTIVITY_DAYS = 14

/** Lower bound for querying the rows of `dailyCounts(…, ACTIVITY_DAYS)` (a day of slack for time zones). */
export const activitySince = (now: DateInput = new Date()) =>
  new Date(toDate(now).getTime() - (ACTIVITY_DAYS + 1) * DAY_MS)

/**
 * How many of `dates` fall on each of the last `days` calendar days, oldest first, today last;
 * for activity charts. Older and future dates are left out.
 */
export function dailyCounts(
  dates: Iterable<DateInput>,
  days: number,
  now: DateInput = new Date(),
  timeZone: string = DEFAULT_TIME_ZONE,
): DailyCount[] {
  const today = toDateKey(now, timeZone)
  const counts = new Map(
    Array.from({ length: days }, (_, i) => [
      addDaysToKey(today, i - days + 1),
      0,
    ]),
  )
  for (const date of dates) {
    const key = toDateKey(date, timeZone)
    const count = counts.get(key)
    if (count !== undefined) counts.set(key, count + 1)
  }
  return [...counts].map(([date, count]) => ({ date, count }))
}
