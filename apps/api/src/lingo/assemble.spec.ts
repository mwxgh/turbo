import { describe, expect, it } from 'vitest'

import { pickItems, seededOrder, timeLimitSec } from './assemble'
import { getExam } from './specs'

const toeic = getExam('TOEIC_LR')

describe('seededOrder', () => {
  const items = Array.from({ length: 30 }, (_, i) => ({
    id: `0190c3a1-0000-7000-8000-${String(i).padStart(12, '0')}`,
  }))
  const ids = (list: { id: string }[]) => list.map((item) => item.id)

  it('is a permutation, fixed for one seed and different for the next day', () => {
    const today = seededOrder(items, 'u1:2026-12-07')
    expect([...ids(today)].sort()).toEqual(ids(items))
    expect(ids(seededOrder(items, 'u1:2026-12-07'))).toEqual(ids(today))
    expect(ids(today)).not.toEqual(ids(items))
    expect(ids(seededOrder(items, 'u1:2026-12-08'))).not.toEqual(ids(today))
    expect(ids(seededOrder(items, 'u2:2026-12-07'))).not.toEqual(ids(today))
  })

  it('keeps the order of the rest when an item leaves', () => {
    const today = seededOrder(items, 'u1:2026-12-07')
    const rest = items.filter((item) => item.id !== today[0]!.id)
    expect(ids(seededOrder(rest, 'u1:2026-12-07'))).toEqual(ids(today.slice(1)))
  })
})

describe('pickItems', () => {
  it('fills the target exactly, skipping items that overshoot', () => {
    const items = [
      { id: 'a', size: 5, used: false },
      { id: 'b', size: 4, used: false },
      { id: 'c', size: 2, used: false },
      { id: 'd', size: 3, used: false },
    ]
    expect(pickItems(items, 10)).toEqual(['a', 'c', 'd'])
  })

  it('prefers items no test uses yet', () => {
    const items = [
      { id: 'old', size: 1, used: true },
      { id: 'new', size: 1, used: false },
    ]
    expect(pickItems(items, 1)).toEqual(['new'])
    expect(pickItems(items, 2)).toEqual(['new', 'old'])
  })

  it('stops short when the pool is too small', () => {
    expect(pickItems([{ id: 'a', size: 3, used: false }], 6)).toEqual(['a'])
  })
})

describe('timeLimitSec', () => {
  it('gives a full test 120 minutes and parts their share', () => {
    const all = Object.fromEntries(
      toeic.sections.flatMap((s) => s.parts.map((p) => [p.code, p.count])),
    )
    expect(timeLimitSec(toeic, all)).toBe(120 * 60)
    // Part 5 = 30 of 100 reading questions → 22.5 of 75 minutes, rounded up
    expect(timeLimitSec(toeic, { P5: 30 })).toBe(23 * 60)
  })
})
