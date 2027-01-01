import { z } from 'zod'

import { findPart, getExam, getPart } from './specs'
import { cardRowSchema, issueLines, itemSchema } from './specs/schemas'

/** Raw items per part code (`{ "P5": [...] }`), each checked against its part's schema. */
const partItems = z.record(z.string(), z.array(z.unknown()))

/** A system deck: one card per term, in study order. */
const deckSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(''),
  topic: z.string().trim().max(50).optional(),
  cards: z.array(cardRowSchema.omit({ topic: true })).min(1),
})

/** A published test; its items are imported (PUBLISHED) before it is made. */
const testSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).default(''),
  /** MINI (default) or FULL */
  kind: z.enum(['MINI', 'FULL']).default('MINI'),
  items: partItems,
})

const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80)

/** A module of the course and its published lessons, both in study order. */
const moduleSchema = z.object({
  slug,
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(''),
  lessons: z
    .array(
      z.object({
        /** Unique among the lessons of every exam */
        slug,
        title: z.string().trim().min(1).max(160),
        summary: z.string().trim().max(500).default(''),
        content: z.string().trim().min(1).max(100_000),
        keyPoints: z.array(z.string().trim().min(1).max(500)).max(20),
        parts: z.array(z.string()).max(10).default([]),
        minutes: z.number().int().min(1).max(600).default(10),
        practicePart: z.string(),
        practiceSkillTag: z.string(),
      }),
    )
    .min(1),
})

/**
 * Lingo content written outside the app (`scripts/content-import.ts`): published items, system
 * decks, published tests and course modules of one exam.
 */
export const lingoContentSchema = z.object({
  exam: z.string().default('TOEIC_LR'),
  items: partItems.default({}),
  decks: z.array(deckSchema).default([]),
  tests: z.array(testSchema).default([]),
  modules: z.array(moduleSchema).default([]),
})

export type LingoContent = z.infer<typeof lingoContentSchema>
export type DeckContent = z.infer<typeof deckSchema>
export type TestContent = z.infer<typeof testSchema>
export type ModuleContent = z.infer<typeof moduleSchema>

/** Every invalid item of the file as `where: issue` lines (an unknown exam or part throws). */
export function contentIssues(content: LingoContent): string[] {
  const exam = getExam(content.exam)
  const groups: [string, Record<string, unknown[]>][] = [
    ['items', content.items],
    ...content.tests.map(
      (t) =>
        [`test "${t.title}"`, t.items] as [string, Record<string, unknown[]>],
    ),
  ]
  const lessonIssues = content.modules
    .flatMap((m) => m.lessons)
    .flatMap((lesson) => [
      ...[...lesson.parts, lesson.practicePart]
        .filter((code) => !findPart(exam, code))
        .map((code) => `lesson "${lesson.slug}": unknown part ${code}`),
      ...(lesson.practiceSkillTag in exam.skillTags
        ? []
        : [
            `lesson "${lesson.slug}": unknown skill tag ${lesson.practiceSkillTag}`,
          ]),
    ])
  const itemIssues = groups.flatMap(([where, parts]) =>
    Object.entries(parts).flatMap(([code, items]) => {
      const { part } = getPart(exam, code)
      const schema = itemSchema(exam, part)
      // Imported items go out PUBLISHED: a photo part cannot go without its photo
      const needsPhoto = part.media.includes('image')
      return items.flatMap((raw, i) => {
        const result = schema.safeParse(raw)
        const issues = result.success ? [] : issueLines(result.error)
        if (needsPhoto && !(raw as { image?: unknown }).image)
          issues.push('needs an image (published on import)')
        return issues.map((issue) => `${where} ${code}[${i}]: ${issue}`)
      })
    }),
  )
  return [...lessonIssues, ...itemIssues]
}
