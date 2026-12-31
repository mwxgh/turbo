import { describe, expect, it } from 'vitest'

import { REVIEW_DAYS, nextReview } from './review'

const now = new Date('2027-01-01T02:00:00Z')
const days = (d: Date) => (d.getTime() - now.getTime()) / (24 * 3600 * 1000)

describe('nextReview', () => {
  it('first review is the day after a lesson is finished', () => {
    const next = nextReview(-1, true, now)
    expect(next.reviewStage).toBe(0)
    expect(days(next.reviewAt)).toBe(1)
  })

  it('each passed review waits longer', () => {
    expect(days(nextReview(0, true, now).reviewAt)).toBe(3)
    expect(days(nextReview(1, true, now).reviewAt)).toBe(7)
  })

  it('keeps the longest gap once the schedule runs out', () => {
    const next = nextReview(REVIEW_DAYS.length + 3, true, now)
    expect(days(next.reviewAt)).toBe(REVIEW_DAYS.at(-1))
  })

  it('a failed review starts again from tomorrow', () => {
    expect(nextReview(4, false, now)).toEqual({
      reviewStage: 0,
      reviewAt: new Date(now.getTime() + 24 * 3600 * 1000),
    })
  })
})
