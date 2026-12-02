import { Rating, State, createEmptyCard, fsrs } from 'ts-fsrs'
import { describe, expect, it } from 'vitest'

import type { LingoCardState } from '@repo/db'

import { daysSinceReview, fromFsrsCard, toFsrsCard } from './vocab.service'

const DAY = 86_400_000

const row = (overrides: Partial<LingoCardState> = {}): LingoCardState => ({
  userId: 'u1',
  cardId: 'c1',
  due: new Date('2026-12-05T00:00:00Z'),
  stability: 3.2,
  difficulty: 5.1,
  elapsedDays: 1,
  scheduledDays: 3,
  learningSteps: 0,
  reps: 2,
  lapses: 0,
  state: State.Review,
  lastReview: new Date('2026-12-02T00:00:00Z'),
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...overrides,
})

describe('toFsrsCard', () => {
  it('maps the DB row to a ts-fsrs card', () => {
    expect(toFsrsCard(row())).toEqual({
      due: new Date('2026-12-05T00:00:00Z'),
      stability: 3.2,
      difficulty: 5.1,
      scheduled_days: 3,
      learning_steps: 0,
      reps: 2,
      lapses: 0,
      state: State.Review,
      last_review: new Date('2026-12-02T00:00:00Z'),
    })
  })

  it('leaves last_review undefined for a card never reviewed', () => {
    expect(toFsrsCard(row({ lastReview: null })).last_review).toBeUndefined()
  })

  it('rejects a state outside ts-fsrs State', () => {
    expect(() => toFsrsCard(row({ state: 7 }))).toThrow(/Invalid FSRS state/)
  })
})

describe('daysSinceReview', () => {
  const now = new Date('2026-12-10T12:00:00Z')

  it('is 0 for a first review', () => {
    expect(daysSinceReview(createEmptyCard(now), now)).toBe(0)
  })

  it('counts whole days since the previous review', () => {
    const card = toFsrsCard(
      row({ lastReview: new Date(now.getTime() - 3.5 * DAY) }),
    )
    expect(daysSinceReview(card, now)).toBe(3)
  })

  it('never goes negative', () => {
    const card = toFsrsCard(row({ lastReview: new Date(now.getTime() + DAY) }))
    expect(daysSinceReview(card, now)).toBe(0)
  })
})

describe('fromFsrsCard', () => {
  it('stores the scheduled card and the given elapsed days', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    const current = toFsrsCard(
      row({ lastReview: new Date(now.getTime() - 2 * DAY) }),
    )
    const next = fsrs({ enable_fuzz: false }).next(
      current,
      now,
      Rating.Good,
    ).card

    const stored = fromFsrsCard(next, daysSinceReview(current, now))

    expect(stored).toMatchObject({
      due: next.due,
      elapsedDays: 2,
      scheduledDays: next.scheduled_days,
      reps: 3,
      state: State.Review,
      lastReview: now,
    })
  })
})
