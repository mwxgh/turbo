import { describe, expect, it } from 'vitest'

import { REVIEW_DAYS, nextReview } from './review'

// 21:00 on 2027-01-01 in Vietnam
const now = new Date('2027-01-01T14:00:00Z')
/** Start of a day in Vietnam (UTC+7) */
const vnDay = (key: string) => new Date(`${key}T00:00:00+07:00`)

describe('nextReview', () => {
  it('first review is due from the start of the next day in Vietnam', () => {
    expect(nextReview(-1, true, now)).toEqual({
      reviewStage: 0,
      reviewAt: vnDay('2027-01-02'),
    })
  })

  it('each passed review waits longer', () => {
    expect(nextReview(0, true, now).reviewAt).toEqual(vnDay('2027-01-04'))
    expect(nextReview(1, true, now).reviewAt).toEqual(vnDay('2027-01-08'))
  })

  it('keeps the longest gap once the schedule runs out', () => {
    const next = nextReview(REVIEW_DAYS.length + 3, true, now)
    expect(next.reviewAt).toEqual(vnDay('2027-03-02'))
  })

  it('a failed review starts again from tomorrow', () => {
    expect(nextReview(4, false, now)).toEqual({
      reviewStage: 0,
      reviewAt: vnDay('2027-01-02'),
    })
  })

  it('uses the Vietnam day, not the UTC one, after 17:00 UTC', () => {
    // 01:00 on 2027-01-02 in Vietnam, still 2027-01-01 in UTC
    const late = new Date('2027-01-01T18:00:00Z')
    expect(nextReview(-1, true, late).reviewAt).toEqual(vnDay('2027-01-03'))
  })
})
