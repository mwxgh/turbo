import { dayRange } from '@repo/utils'

/** Days until the next review after `stage` reviews passed in a row (the last one repeats). */
export const REVIEW_DAYS = [1, 3, 7, 14, 30, 60]

const DAY = 24 * 3600 * 1000

/**
 * Where a lesson's review schedule goes next: a passed review moves it one step further, a failed
 * one starts again from tomorrow. A lesson just finished is `nextReview(-1, true, now)`. Due from
 * the start of that day in Vietnam, so the morning digest and dashboard count it that day.
 */
export function nextReview(stage: number, passed: boolean, now: Date) {
  const next = passed ? stage + 1 : 0
  const days = REVIEW_DAYS[Math.min(next, REVIEW_DAYS.length - 1)]!
  return {
    reviewStage: next,
    reviewAt: dayRange(new Date(now.getTime() + days * DAY)).start,
  }
}
