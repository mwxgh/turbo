import { describe, expect, it } from 'vitest'

import { totalOf } from './roadmap.service'

const sections = [{ code: 'LISTENING' }, { code: 'READING' }]

describe('totalOf', () => {
  it('adds the scaled score of every section', () => {
    expect(
      totalOf(
        { LISTENING: { scaled: 400 }, READING: { scaled: 350 } },
        sections,
      ),
    ).toBe(750)
  })

  it('is null when a section is missing or unscaled, so half a test is no estimate', () => {
    expect(totalOf({ READING: { scaled: 300 } }, sections)).toBeNull()
    expect(
      totalOf({ LISTENING: {}, READING: { scaled: 300 } }, sections),
    ).toBeNull()
    expect(totalOf(null, sections)).toBeNull()
  })
})
