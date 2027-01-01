import { describe, expect, it } from 'vitest'

import { contentIssues, lingoContentSchema } from './content-file'

const p5 = {
  difficulty: 'EASY',
  questions: [
    {
      text: 'She ------- here.',
      options: ['work', 'works', 'working', 'to work'],
      answer: 1,
    },
  ],
}

describe('lingo content file', () => {
  it('fills defaults and finds no issue in valid items', () => {
    const content = lingoContentSchema.parse({ items: { P5: [p5] } })
    expect(content).toMatchObject({ exam: 'TOEIC_LR', decks: [], tests: [] })
    expect(contentIssues(content)).toEqual([])
  })

  it('names the item and test of every issue', () => {
    const content = lingoContentSchema.parse({
      items: { P5: [p5, { ...p5, passage: 'Dear team' }] },
      tests: [{ title: 'Mini', items: { P5: [{ difficulty: 'EASY' }] } }],
    })
    expect(contentIssues(content)).toEqual([
      'items P5[1]: passage: P5 items have no passage',
      'test "Mini" P5[0]: questions: Invalid input: expected array, received undefined',
    ])
  })

  it('refuses a photo item without its photo, since imports publish at once', () => {
    const p1 = {
      difficulty: 'EASY',
      scene: 'A man at a desk',
      questions: [{ options: ['a', 'b', 'c', 'd'], answer: 0 }],
    }
    const content = lingoContentSchema.parse({ items: { P1: [p1] } })
    expect(contentIssues(content)).toContain(
      'items P1[0]: needs an image (published on import)',
    )
  })

  it('checks the part and skill tag of every lesson', () => {
    const lesson = {
      slug: 'a1-be',
      title: 'To be',
      content: '# To be',
      keyPoints: [],
      practicePart: 'GRAMMAR',
      practiceSkillTag: 'a1.be',
    }
    const issues = (extra: object) =>
      contentIssues(
        lingoContentSchema.parse({
          exam: 'EN_BASIC',
          modules: [
            { slug: 'a1', title: 'A1', lessons: [{ ...lesson, ...extra }] },
          ],
        }),
      )
    expect(issues({})).toEqual([])
    expect(issues({ practicePart: 'P5', practiceSkillTag: 'nope' })).toEqual([
      'lesson "a1-be": unknown part P5',
      'lesson "a1-be": unknown skill tag nope',
    ])
  })

  it('refuses a deck without cards', () => {
    expect(
      lingoContentSchema.safeParse({ decks: [{ title: 'Bài 01', cards: [] }] })
        .success,
    ).toBe(false)
  })
})
