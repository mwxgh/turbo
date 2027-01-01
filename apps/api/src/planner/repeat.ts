import type { PlannerRepeat } from '@repo/db'
import { addDaysToKey, toDay } from '@repo/utils'

/** The day (`yyyy-MM-dd`) a repeating task comes back after `from`. */
export function nextRepeatDay(repeat: PlannerRepeat, from: string): string {
  if (repeat === 'DAILY') return addDaysToKey(from, 1)
  if (repeat === 'WEEKLY') return addDaysToKey(from, 7)
  if (repeat === 'WEEKDAYS') {
    // Friday → Monday, Saturday → Monday, otherwise the next day
    const weekday = toDay(from).getUTCDay()
    return addDaysToKey(from, weekday === 5 ? 3 : weekday === 6 ? 2 : 1)
  }
  // Same day next month, or its last day ("31/1" → "28/2")
  const [year, month, day] = from.split('-').map(Number) as [
    number,
    number,
    number,
  ]
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(day, last)))
    .toISOString()
    .slice(0, 10)
}

/**
 * The first day after `from` the task comes back that is also after `today`: a repeating task
 * done late does not spawn a copy that is already overdue.
 */
export function nextRepeatAfter(
  repeat: PlannerRepeat,
  from: string,
  today: string,
): string {
  let next = nextRepeatDay(repeat, from)
  while (next <= today) next = nextRepeatDay(repeat, next)
  return next
}
