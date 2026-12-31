import { describe, expect, it } from 'vitest'

import { nextRepeatDay } from './repeat'

describe('nextRepeatDay', () => {
  it.each([
    ['DAILY', '2026-12-31', '2027-01-01'],
    ['WEEKLY', '2026-12-28', '2027-01-04'],
    ['WEEKDAYS', '2027-01-01', '2027-01-04'], // Friday → Monday
    ['WEEKDAYS', '2027-01-02', '2027-01-04'], // Saturday → Monday
    ['WEEKDAYS', '2027-01-04', '2027-01-05'],
    ['MONTHLY', '2026-12-15', '2027-01-15'],
    ['MONTHLY', '2027-01-31', '2027-02-28'],
    ['MONTHLY', '2028-01-31', '2028-02-29'],
  ] as const)('%s after %s is %s', (repeat, from, next) => {
    expect(nextRepeatDay(repeat, from)).toBe(next)
  })
})
