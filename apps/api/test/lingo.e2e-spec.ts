import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import { AccessTokens } from '@repo/nest-common/auth'
import { addDaysToKey, toDateKey, toDay } from '@repo/utils'

import { AdminService } from '../src/lingo/admin.service'
import { lingoContentSchema } from '../src/lingo/content-file'
import { createApp } from './create-app'
import { toeicTestContent } from './lingo-content'

interface Question {
  id: string
  options: string[]
  answer?: number
  correct?: boolean | null
  explanationVi?: string
}
interface Attempt {
  id: string
  total: number
  correct: number | null
  submittedAt: string | null
  scores: Record<string, { correct: number; total: number }> | null
  questions: Question[]
}

interface Roadmap {
  target: number
  estimate: number | null
  stages: {
    id: string
    status: string
    tasks: { kind: string; done: boolean }[]
  }[]
  plan: {
    start: string | null
    currentWeek: number | null
    weeks: { week: number; status: string }[]
  }
}

describe('Lingo (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  let admin: string
  let learner: string
  let other: string

  /** Lingo rows reference the user: sign in as a real (throwaway) user row. */
  async function userToken(role: 'USER' | 'ADMIN') {
    const user = await prisma.user.create({
      data: { email: `lingo-${randomUUID()}@test.local`, role },
    })
    const token = await app
      .get(AccessTokens)
      .sign({ id: user.id, sessionId: randomUUID(), role })
    return `Bearer ${token}`
  }

  const as = (auth: string) => ({
    get: (path: string) =>
      request(app.getHttpServer())
        .get(`/api/lingo${path}`)
        .set('authorization', auth),
    post: (path: string, body?: object) =>
      request(app.getHttpServer())
        .post(`/api/lingo${path}`)
        .set('authorization', auth)
        .send(body),
    put: (path: string, body: object) =>
      request(app.getHttpServer())
        .put(`/api/lingo${path}`)
        .set('authorization', auth)
        .send(body),
    delete: (path: string) =>
      request(app.getHttpServer())
        .delete(`/api/lingo${path}`)
        .set('authorization', auth),
  })

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
    // Lingo content is shared: start from an empty bank
    await prisma.lingoTest.deleteMany()
    await prisma.lingoAttempt.deleteMany()
    await prisma.lingoItem.deleteMany()
    await prisma.lingoBatch.deleteMany()
    await prisma.lingoDeck.deleteMany()
    await prisma.lingoPodcast.deleteMany()
    admin = await userToken('ADMIN')
    learner = await userToken('USER')
    other = await userToken('USER')
  })

  afterAll(async () => {
    await app.close()
  })

  it('lists exams, only TOEIC open', async () => {
    const res = await as(learner).get('/exams').expect(200)
    expect(res.body).toContainEqual(
      expect.objectContaining({ code: 'TOEIC_LR', available: true }),
    )
    await as(learner).get('/exams/HSK').expect(404)
  })

  it('keeps admin routes for admins', async () => {
    await as(learner).post('/admin/items/import', {}).expect(403)
    await as(learner).get('/admin/items').expect(403)
    await as(learner).get('/admin/dashboard/TOEIC_LR').expect(403)
    const dashboard = await as(admin)
      .get('/admin/dashboard/TOEIC_LR')
      .expect(200)
    expect(dashboard.body).toMatchObject({
      items: { PUBLISHED: expect.any(Number) as number },
      activeLearners: expect.any(Number) as number,
    })
    expect((dashboard.body as { activity: unknown[] }).activity).toHaveLength(
      14,
    )
  })

  it('imports a content file once', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    const content = lingoContentSchema.parse(toeicTestContent())
    const total = Object.values(content.items).flat().length
    const first = await service.importContent(adminId, content)
    expect(first).toMatchObject({
      items: { succeeded: total, failed: 0 },
      cards: { succeeded: 7, duplicates: 0, decks: 1 },
      tests: [{ title: 'e2e mini test' }],
    })
    const again = await service.importContent(adminId, content)
    expect(again).toMatchObject({
      // The test's 3 items are imported again too
      items: { succeeded: 0, duplicates: total + 3 },
      cards: { succeeded: 0, duplicates: 7 },
      tests: [{ id: first.tests[0]!.id }],
    })
    const library = (await as(learner).get('/exams/TOEIC_LR/tests').expect(200))
      .body as { items: { title: string; questions: number }[] }
    expect(library.items.map((t) => [t.title, t.questions])).toEqual([
      ['e2e mini test', 3],
    ])
    const exam = await as(learner).get('/exams/TOEIC_LR').expect(200)
    const parts = (
      exam.body as {
        sections: { parts: { code: string; published: number }[] }[]
      }
    ).sections.flatMap((s) => s.parts)
    expect(parts.find((p) => p.code === 'P5')?.published).toBe(30)
  })

  it('imports a course: lessons, practice and progress of one skill', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    const lesson = {
      slug: 'e2e-basic-be',
      title: 'e2e to be',
      content: '# To be',
      keyPoints: ['I am'],
      practicePart: 'GRAMMAR',
      practiceSkillTag: 'a1.be',
    }
    const course = (title: string, exam = 'EN_BASIC') =>
      lingoContentSchema.parse({
        exam,
        items: {
          GRAMMAR: [
            {
              difficulty: 'EASY',
              questions: [
                {
                  text: 'I ___ e2e.',
                  options: ['am', 'is', 'are'],
                  answer: 0,
                  skillTags: ['a1.be'],
                },
              ],
            },
          ],
        },
        modules: [
          { slug: 'e2e-basic', title: 'A1', lessons: [{ ...lesson, title }] },
        ],
      })
    await service.importContent(adminId, course('e2e to be'))
    // A second import updates the lesson in place
    await service.importContent(adminId, course('e2e to be 2'))
    const list = await as(learner).get('/lessons/EN_BASIC').expect(200)
    expect(list.body).toMatchObject({
      modules: [
        {
          lessons: [
            {
              id: lesson.slug,
              title: 'e2e to be 2',
              progress: { answered: 0, done: false },
            },
          ],
        },
      ],
    })
    const dashboard = await as(learner).get('/dashboard/EN_BASIC').expect(200)
    expect(dashboard.body).toMatchObject({ roadmap: null })
    await as(learner)
      .post('/attempts')
      .send({ exam: 'EN_BASIC', part: 'GRAMMAR', skillTag: 'a1.be', count: 10 })
      .expect(201)

    // A lesson slug of one exam cannot be taken over by another
    const stolen = course('stolen', 'TOEIC_LR')
    stolen.items = {}
    await expect(service.importContent(adminId, stolen)).rejects.toThrow(
      'Lessons of another exam',
    )
  })

  it('imports podcasts and serves their timed transcript', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    const podcast = (title: string) =>
      lingoContentSchema.parse({
        exam: 'EN_BASIC',
        podcasts: [
          {
            slug: 'e2e-episode',
            title,
            series: 'E2E Show',
            difficulty: 'EASY',
            audio: 'uploads/lingo/e2e-episode.mp3',
            lines: [
              {
                start: 0,
                end: 2.5,
                text: 'Hello and welcome.',
                words: [0, 0.6, 1.2],
              },
              { start: 2.5, end: 5, text: 'I am Anna.' },
            ],
            sourceUrl: 'https://learningenglish.voanews.com/a/1.html',
          },
          {
            slug: 'e2e-episode-b',
            title: 'e2e episode b',
            series: 'E2E Show',
            difficulty: 'EASY',
            audio: 'uploads/lingo/e2e-episode-b.mp3',
            lines: [{ start: 0, end: 1, text: 'Bye.' }],
          },
          {
            slug: 'e2e-other',
            title: 'e2e other show',
            series: 'Other Show',
            difficulty: 'HARD',
            audio: 'uploads/lingo/e2e-episode-b.mp3',
            lines: [{ start: 0, end: 1, text: 'Bye.' }],
          },
        ],
      })
    await service.importContent(adminId, podcast('e2e episode'))
    // A second import updates the episode in place
    await service.importContent(adminId, podcast('e2e episode 2'))

    const list = await as(learner).get('/podcasts/EN_BASIC').expect(200)
    expect(list.body).toHaveLength(3)
    const show = await as(learner)
      .get('/podcasts/EN_BASIC?series=E2E%20Show')
      .expect(200)
    expect(show.body).toEqual([
      expect.objectContaining({ id: 'e2e-episode', title: 'e2e episode 2' }),
      expect.objectContaining({ id: 'e2e-episode-b', series: 'E2E Show' }),
    ])
    const series = await as(learner)
      .get('/podcasts/EN_BASIC/series')
      .expect(200)
    expect(series.body).toEqual([
      { name: 'E2E Show', count: 2, difficulties: ['EASY'] },
      { name: 'Other Show', count: 1, difficulties: ['HARD'] },
    ])
    const one = await as(learner)
      .get('/podcasts/EN_BASIC/e2e-episode')
      .expect(200)
    expect(one.body).toMatchObject({
      lines: [
        { text: 'Hello and welcome.', words: [0, 0.6, 1.2] },
        { start: 2.5 },
      ],
      audioUrl: expect.stringContaining('e2e-episode.mp3') as string,
      prev: null,
      next: { id: 'e2e-episode-b', title: 'e2e episode b' },
    })
    const last = await as(learner)
      .get('/podcasts/EN_BASIC/e2e-episode-b')
      .expect(200)
    expect(last.body).toMatchObject({
      prev: { id: 'e2e-episode' },
      next: null,
    })
    await as(learner).get('/podcasts/TOEIC_LR/e2e-episode').expect(404)

    // Search in what is said (Elasticsearch; the import re-indexed the lines)
    const search = async (q: string) =>
      (
        await as(learner)
          .get(`/podcasts/EN_BASIC/search?q=${encodeURIComponent(q)}`)
          .expect(200)
      ).body as {
        id: string
        matches: { line: number; start: number; text: string }[]
      }[]
    // Stemmed: "welcomes" finds "welcome"
    expect(await search('welcomes')).toEqual([
      {
        id: 'e2e-episode',
        title: 'e2e episode 2',
        series: 'E2E Show',
        matches: [{ line: 0, start: 0, text: 'Hello and welcome.' }],
      },
    ])
    expect((await search('"am Anna"'))[0]).toMatchObject({
      id: 'e2e-episode',
      matches: [{ line: 1, start: 2.5 }],
    })
    expect((await search('bye')).map((e) => e.id).sort()).toEqual([
      'e2e-episode-b',
      'e2e-other',
    ])
    expect(await search('zebra')).toEqual([])
    await as(learner).get('/podcasts/EN_BASIC/search?q=a').expect(400)
    expect(
      lingoContentSchema.safeParse({
        podcasts: [
          {
            slug: 'bad',
            title: 'Bad',
            difficulty: 'EASY',
            audio: 'uploads/x.mp3',
            lines: [{ start: 3, end: 1, text: 'Backwards' }],
          },
        ],
      }).success,
    ).toBe(false)
    expect(
      lingoContentSchema.safeParse({
        podcasts: [
          {
            slug: 'bad',
            title: 'Bad',
            difficulty: 'EASY',
            audio: 'uploads/x.mp3',
            lines: [{ start: 0, end: 1, text: 'Two words', words: [0] }],
          },
        ],
      }).success,
    ).toBe(false)
  })

  it('runs the daily session of a course, step by step', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    await service.importContent(
      adminId,
      lingoContentSchema.parse({
        exam: 'EN_BASIC',
        items: {
          READING: [
            {
              difficulty: 'EASY',
              passage: 'Lan is a nurse. She works in Hue.',
              questions: ['What is her job?', 'Where does she work?'].map(
                (text) => ({
                  text,
                  options: ['one', 'two', 'three'],
                  answer: 0,
                  skillTags: ['comprehension.reading'],
                }),
              ),
            },
          ],
        },
        decks: [
          {
            title: 'e2e daily',
            cards: [{ term: 'nurse', meaningVi: 'y tá', example: 'A nurse.' }],
          },
        ],
      }),
    )
    const someone = await userToken('USER')
    const plan = async () =>
      (await as(someone).get('/daily/EN_BASIC').expect(200)).body as {
        steps: { id: string; done: boolean }[]
        cards: { id: string; term: string }[]
        input: string
        writing: { words: { term: string }[]; text: string | null }
      }
    const start = await plan()
    expect(start.steps.slice(0, 3)).toEqual([
      { id: 'WORDS', done: false },
      { id: 'INPUT', done: false },
      { id: 'WRITE', done: false },
    ])
    expect(start.input).toBe('READING')
    const nurse = start.cards.find((c) => c.term === 'nurse')!
    await as(someone)
      .post(`/cards/${nurse.id}/review`, { rating: 3 })
      .expect(200)
    // Twice: a step is stored once
    await as(someone)
      .post('/daily/EN_BASIC/steps', { step: 'WORDS' })
      .expect(204)
    await as(someone)
      .post('/daily/EN_BASIC/steps', { step: 'WORDS' })
      .expect(204)
    await as(someone)
      .post('/daily/EN_BASIC/steps', { step: 'NOPE' })
      .expect(400)

    const attempt = (
      await as(someone)
        .post('/daily/EN_BASIC/practice', { step: 'INPUT' })
        .expect(201)
    ).body as { parts: string[]; questions: { id: string }[] }
    expect(attempt).toMatchObject({ parts: ['READING'], total: 2 })

    await as(someone)
      .post('/daily/EN_BASIC/writing', { text: 'I am a nurse.' })
      .expect(200)
    const later = await plan()
    expect(later.cards).toEqual([])
    expect(later.steps.filter((s) => s.done).map((s) => s.id)).toEqual([
      'WORDS',
      'WRITE',
    ])
    expect(later.writing).toMatchObject({
      words: [{ term: 'nurse' }],
      text: 'I am a nurse.',
    })
    const rows = await prisma.lingoDailySession.findMany({
      where: { writing: 'I am a nurse.' },
    })
    expect(rows.map((r) => r.steps)).toEqual([['WORDS', 'WRITE']])
    await as(someone).get('/daily/TOEIC_LR').expect(404)
  })

  it('imports a deck with the same term twice once', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    const content = lingoContentSchema.parse(toeicTestContent())
    const deck = content.decks[0]!
    deck.title = 'e2e duplicate terms'
    deck.cards = [deck.cards[0]!, { ...deck.cards[0]!, term: 'ACCEPT' }]
    content.items = {}
    content.tests = []
    const result = await service.importContent(adminId, content)
    expect(result.cards).toMatchObject({ succeeded: 1, duplicates: 1 })
  })

  it('refuses to publish a test whose items are not all published', async () => {
    const service = app.get(AdminService)
    const { id: adminId } = await prisma.user.findFirstOrThrow({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'desc' },
    })
    const content = lingoContentSchema.parse(toeicTestContent())
    content.tests[0]!.title = 'e2e partial test'
    const draft = { exam: 'TOEIC_LR', part: 'P5' }
    await prisma.lingoItem.updateMany({
      where: draft,
      data: { status: 'DRAFT' },
    })
    try {
      await expect(service.importContent(adminId, content)).rejects.toThrow(
        /e2e partial test/,
      )
      expect(
        await prisma.lingoTest.count({ where: { title: 'e2e partial test' } }),
      ).toBe(0)
    } finally {
      await prisma.lingoItem.updateMany({
        where: draft,
        data: { status: 'PUBLISHED' },
      })
    }
  })

  it('serves the course and practises one lesson’s skill', async () => {
    const course = (await as(learner).get('/lessons/TOEIC_LR').expect(200))
      .body as { modules: { id: string; lessons: { id: string }[] }[] }
    expect(course.modules.map((m) => m.id)).toEqual([
      'grammar',
      'vocab',
      'listening',
      'reading',
      'strategy',
    ])
    expect(course.modules.flatMap((m) => m.lessons)).toHaveLength(26)

    const lesson = (
      await as(learner).get('/lessons/TOEIC_LR/word-form').expect(200)
    ).body as {
      content: string
      keyPoints: string[]
      practice: { part: string; skillTag: string }
      progress: { answered: number } | null
      previous: unknown
      next: { id: string }
    }
    expect(lesson.content).toMatch(/^## /)
    expect(lesson.keyPoints.length).toBeGreaterThan(1)
    expect(lesson.practice).toEqual({
      part: 'P5',
      skillTag: 'grammar.word-form',
    })
    expect(lesson).toMatchObject({ previous: null, next: { id: 'verb-tense' } })
    await as(learner).get('/lessons/TOEIC_LR/nope').expect(404)

    const quick = (
      await as(learner)
        .post('/attempts', {
          exam: 'TOEIC_LR',
          part: 'P5',
          skillTag: 'grammar.word-form',
          count: 5,
        })
        .expect(201)
    ).body as Attempt
    expect(quick.total).toBeGreaterThan(0)
    const tagged = await prisma.lingoQuestion.findMany({
      where: { id: { in: quick.questions.map((q) => q.id) } },
      select: { skillTags: true, item: { select: { questions: true } } },
    })
    // Every item drawn has a word-form question
    expect(
      tagged.every((q) =>
        q.item.questions.some((x) => x.skillTags.includes('grammar.word-form')),
      ),
    ).toBe(true)
  })

  it('lets an admin write a lesson that learners see once published', async () => {
    const module = (
      await as(admin)
        .post('/admin/lesson-modules', {
          exam: 'TOEIC_LR',
          slug: 'e2e-module',
          title: 'E2E module',
          order: 99,
        })
        .expect(201)
    ).body as { id: string }
    const body = {
      moduleId: module.id,
      slug: 'e2e-lesson',
      title: 'E2E lesson',
      content: '## Heading\n\nText',
      keyPoints: ['One'],
      parts: ['P5'],
      practicePart: 'P5',
      practiceSkillTag: 'grammar.word-form',
    }
    await as(learner).post('/admin/lessons', body).expect(403)
    await as(admin)
      .post('/admin/lessons', { ...body, slug: 'e2e-bad', parts: ['P9'] })
      .expect(400)
    const lesson = (await as(admin).post('/admin/lessons', body).expect(201))
      .body as { id: string; status: string }
    expect(lesson.status).toBe('DRAFT')
    await as(learner).get('/lessons/TOEIC_LR/e2e-lesson').expect(404)

    await as(admin)
      .put(`/admin/lessons/${lesson.id}`, { ...body, status: 'PUBLISHED' })
      .expect(200)
    const seen = (
      await as(learner).get('/lessons/TOEIC_LR/e2e-lesson').expect(200)
    ).body as { content: string; previous: { id: string } }
    expect(seen.content).toBe('## Heading\n\nText')
    expect(seen.previous.id).toBe('review-mistakes')

    const course = (await as(admin).get('/admin/courses/TOEIC_LR').expect(200))
      .body as { slug: string; lessons: { slug: string }[] }[]
    expect(course.at(-1)).toMatchObject({
      slug: 'e2e-module',
      lessons: [{ slug: 'e2e-lesson' }],
    })

    await as(admin).delete(`/admin/lesson-modules/${module.id}`).expect(204)
    await as(learner).get('/lessons/TOEIC_LR/e2e-lesson').expect(404)
  })

  it('imports valid items as drafts and reports invalid rows', async () => {
    const res = await as(admin)
      .post('/admin/items/import', {
        exam: 'TOEIC_LR',
        part: 'P5',
        fileName: 'batch.json',
        items: [
          {
            difficulty: 'EASY',
            questions: [
              {
                text: 'The office ------- at 9 a.m.',
                options: ['open', 'opens', 'opening', 'to open'],
                answer: 1,
              },
            ],
          },
          {
            difficulty: 'EASY',
            questions: [{ text: 'x', options: ['a'], answer: 0 }],
          },
        ],
      })
      .expect(200)
    expect(res.body).toMatchObject({
      succeeded: 1,
      failed: 1,
      errors: [{ line: 2 }],
    })

    const drafts = await as(admin)
      .get('/admin/items?filter[status]=DRAFT')
      .expect(200)
    const items = (drafts.body as { items: { id: string }[] }).items
    expect(items).toHaveLength(1)
    await as(admin)
      .post('/admin/items/status', { ids: [items[0]!.id], status: 'REJECTED' })
      .expect(200)
  })

  it('runs a practice attempt: no answers before submit, graded after', async () => {
    const started = await as(learner)
      .post('/attempts', { exam: 'TOEIC_LR', part: 'P5', count: 3 })
      .expect(201)
    const attempt = started.body as Attempt
    expect(attempt.questions).toHaveLength(3)
    expect(attempt.questions[0]).not.toHaveProperty('answer')
    expect(attempt.questions[0]).not.toHaveProperty('explanationVi')

    const [first, second] = attempt.questions
    await as(learner)
      .put(`/attempts/${attempt.id}/answers/${first!.id}`, { choice: 9 })
      .expect(400)
    await as(learner)
      .put(`/attempts/${attempt.id}/answers/${first!.id}`, {
        choice: 0,
        timeMs: 1200,
      })
      .expect(204)
    await as(learner)
      .put(`/attempts/${attempt.id}/answers/${second!.id}`, { choice: 1 })
      .expect(204)
    // Someone else's attempt does not exist for them
    await as(other).get(`/attempts/${attempt.id}`).expect(404)

    const submitted = (
      await as(learner).post(`/attempts/${attempt.id}/submit`).expect(200)
    ).body as Attempt
    const expected = submitted.questions.filter(
      (q, i) => (i === 0 && q.answer === 0) || (i === 1 && q.answer === 1),
    ).length
    expect(submitted.submittedAt).not.toBeNull()
    expect(submitted.correct).toBe(expected)
    expect(submitted.scores).toEqual({ R: { correct: expected, total: 3 } })
    expect(submitted.questions[2]).toMatchObject({ correct: false })
    expect(submitted.questions[0]).toHaveProperty('explanationVi')

    await as(learner)
      .put(`/attempts/${attempt.id}/answers/${first!.id}`, { choice: 1 })
      .expect(409)

    const mistakes = (await as(learner).get('/mistakes/TOEIC_LR').expect(200))
      .body as Question[]
    expect(mistakes).toHaveLength(3 - expected)

    const retry = await as(learner)
      .post('/attempts', { exam: 'TOEIC_LR', part: 'P5', source: 'MISTAKES' })
      .expect(201)
    expect((retry.body as Attempt).total).toBe(3 - expected)
  })

  it('never keeps an answer saved after grading (save and submit at once)', async () => {
    const racer = await userToken('USER')
    const attempt = (
      await as(racer)
        .post('/attempts', { exam: 'TOEIC_LR', part: 'P5', count: 3 })
        .expect(201)
    ).body as Attempt
    const saves = attempt.questions.map((q) =>
      as(racer).put(`/attempts/${attempt.id}/answers/${q.id}`, { choice: 0 }),
    )
    const results = await Promise.all([
      ...saves,
      as(racer).post(`/attempts/${attempt.id}/submit`),
    ])
    expect(results.at(-1)!.status).toBe(200)
    for (const r of results.slice(0, -1)) expect([204, 409]).toContain(r.status)
    const answers = await prisma.lingoAnswer.findMany({
      where: { attemptId: attempt.id },
      select: {
        response: true,
        correct: true,
        question: { select: { answer: true } },
      },
    })
    for (const a of answers) {
      const choice = (a.response as { choice?: number } | null)?.choice
      const key = (a.question.answer as { choice: number }).choice
      expect(a.correct).toBe(choice !== undefined && choice === key)
    }
  })

  it('places a learner with a short test of every part and starts the roadmap', async () => {
    const before = (await as(other).get('/roadmap/TOEIC_LR').expect(200))
      .body as Roadmap
    expect(before).toMatchObject({ target: 650, estimate: null })
    expect(before.stages[0]).toMatchObject({
      id: 'foundation',
      status: 'current',
    })
    // The 12-week plan starts with the placement test
    expect(before.plan).toMatchObject({ start: null, currentWeek: null })
    expect(before.plan.weeks).toHaveLength(12)

    const placement = (
      await as(other)
        .post('/attempts', { exam: 'TOEIC_LR', placement: true })
        .expect(201)
    ).body as Attempt & { mode: string; parts: string[]; timeLimitSec: number }
    expect(placement.mode).toBe('PLACEMENT')
    // No Part 1 content: every other part, a few questions each
    expect(placement.parts).toEqual(['P2', 'P3', 'P4', 'P5', 'P6', 'P7'])
    expect(placement.total).toBeGreaterThanOrEqual(20)
    expect(placement.timeLimitSec).toBeGreaterThan(0)

    for (const q of placement.questions)
      await as(other)
        .put(`/attempts/${placement.id}/answers/${q.id}`, { choice: 0 })
        .expect(204)
    const graded = (
      await as(other).post(`/attempts/${placement.id}/submit`).expect(200)
    ).body as { scores: Record<string, { scaled?: number }> }
    expect(graded.scores.L?.scaled).toBeGreaterThanOrEqual(5)
    expect(graded.scores.R?.scaled).toBeGreaterThanOrEqual(5)
    const placements = (
      await as(other)
        .get(
          `/attempts?filter=${encodeURIComponent(JSON.stringify({ mode: 'PLACEMENT' }))}`,
        )
        .expect(200)
    ).body as { items: { id: string }[] }
    expect(placements.items.map((a) => a.id)).toEqual([placement.id])

    const after = (await as(other).get('/roadmap/TOEIC_LR').expect(200))
      .body as Roadmap
    expect(after.estimate).toBe(
      graded.scores.L!.scaled! + graded.scores.R!.scaled!,
    )
    expect(after.stages[0]!.tasks[0]).toMatchObject({
      kind: 'placement',
      done: true,
    })
    expect(after.plan.currentWeek).toBe(1)
    expect(after.plan.weeks[0]).toMatchObject({ week: 1, status: 'current' })
    expect(Date.parse(after.plan.start!)).toBeLessThanOrEqual(Date.now())
  })

  it('reviews vocabulary with FSRS and counts it on the dashboard', async () => {
    await as(learner)
      .put('/goals/TOEIC_LR', { newCardsPerDay: 5, targetScore: 650 })
      .expect(200)
    const queue = (await as(learner).get('/review?exam=TOEIC_LR').expect(200))
      .body as {
      cards: { id: string; isNew: boolean }[]
    }
    expect(queue.cards).toHaveLength(5)
    expect(queue.cards.every((c) => c.isNew)).toBe(true)

    const reviewed = await as(learner)
      .post(`/cards/${queue.cards[0]!.id}/review`, { rating: 3 })
      .expect(200)
    expect(reviewed.body).toMatchObject({ reps: 1 })
    await as(learner)
      .post(`/cards/${queue.cards[1]!.id}/review`, { rating: 5 })
      .expect(400)
    // Random order, but the same all day: a reload goes on with the next card
    const again = (await as(learner).get('/review?exam=TOEIC_LR').expect(200))
      .body as { cards: { id: string }[] }
    expect(again.cards.map((c) => c.id)).toEqual(
      queue.cards.slice(1).map((c) => c.id),
    )

    const dashboard = (await as(learner).get('/dashboard/TOEIC_LR').expect(200))
      .body as {
      goal: { targetScore: number }
      review: { new: number }
      totals: { attempts: number; answered: number }
      streak: number
      activity: { date: string; count: number }[]
    }
    expect(dashboard).toMatchObject({
      goal: { targetScore: 650 },
      review: { new: 4 },
      totals: { attempts: 1, answered: 3 },
      streak: 1,
      roadmap: { target: 650 },
      lessons: { total: expect.any(Number) as number },
    })
    expect(dashboard.activity.at(-1)?.count).toBe(3)

    // A review day stays in the streak after the same cards are reviewed again later
    const { userId } = reviewed.body as { userId: string }
    expect(
      await prisma.lingoReviewDay.count({
        where: { userId, exam: 'TOEIC_LR' },
      }),
    ).toBe(1)
    await prisma.lingoReviewDay.create({
      data: {
        userId,
        exam: 'TOEIC_LR',
        day: toDay(addDaysToKey(toDateKey(new Date()), -1)),
      },
    })
    const later = (await as(learner).get('/dashboard/TOEIC_LR').expect(200))
      .body as { streak: number }
    expect(later.streak).toBe(2)
  })

  it('learns the "từ mở rộng" of a card in the learner\'s own deck', async () => {
    const card = await prisma.lingoCard.findFirstOrThrow({
      where: { term: 'accept', deck: { ownerId: null } },
    })
    const words = (card.extensions as { term?: string }[]).filter(
      (e) => e.term,
    ).length
    expect(words).toBeGreaterThan(2)
    // A double click: both requests at once still make one deck
    const [first, second] = await Promise.all([
      as(learner).post(`/cards/${card.id}/extensions`).expect(200),
      as(learner).post(`/cards/${card.id}/extensions`).expect(200),
    ])
    expect(first.body.deckId).toBe(second.body.deckId)
    expect(first.body.added + second.body.added).toBe(words)
    const again = await as(learner)
      .post(`/cards/${card.id}/extensions`)
      .expect(200)
    expect(again.body).toMatchObject({ added: 0, known: words })

    const decks = (await as(learner).get('/decks?exam=TOEIC_LR').expect(200))
      .body as { title: string; ownerId: string | null; cards: number }[]
    expect(decks.filter((d) => d.title === 'Từ mở rộng của tôi')).toEqual([
      expect.objectContaining({ cards: words }),
    ])
    // Only the learner sees it
    const others = (await as(other).get('/decks?exam=TOEIC_LR').expect(200))
      .body as { title: string }[]
    expect(others.map((d) => d.title)).not.toContain('Từ mở rộng của tôi')
  })

  it('searches cards in Postgres: accents optional, typos, own decks private', async () => {
    const search = async (auth: string, q: string) =>
      (
        await as(auth)
          .get(`/cards/search?exam=TOEIC_LR&q=${encodeURIComponent(q)}`)
          .expect(200)
      ).body as {
        items: { term: string; meaningVi: string; deckTitle: string }[]
      }

    const exact = await search(learner, 'contract')
    expect(exact.items[0]).toMatchObject({ term: 'contract' })
    // Vietnamese without accents: cards meaning "hợp đồng" come first
    const vi = (await search(learner, 'hop dong')).items
    expect(vi[0]?.meaningVi).toContain('hợp đồng')
    expect(vi.slice(0, 5).map((i) => i.term)).toContain('contract')
    // A typo
    const typo = (await search(learner, 'contrct')).items
    expect(typo.slice(0, 3).map((i) => i.term)).toContain('contract')
    // "accept responsibilities for" is in the learner's own deck (từ mở rộng above)
    const own = (await search(learner, 'accept responsibilities')).items
    expect(own).toContainEqual(
      expect.objectContaining({ deckTitle: 'Từ mở rộng của tôi' }),
    )
    const others = (await search(other, 'accept responsibilities')).items
    expect(others.map((i) => i.deckTitle)).not.toContain('Từ mở rộng của tôi')

    await as(learner).get('/cards/search?q=').expect(400)
  })

  it('"Đã biết" takes a card out of the review list for good', async () => {
    const queue = (await as(other).get('/review?exam=TOEIC_LR').expect(200))
      .body as { newPerDay: number; cards: { id: string; isNew: boolean }[] }
    expect(queue.newPerDay).toBe(20)
    const card = queue.cards.find((c) => c.isNew)!

    await as(other).post(`/cards/${card.id}/known`).expect(200)

    const after = (await as(other).get('/review?exam=TOEIC_LR').expect(200))
      .body as { cards: { id: string }[] }
    expect(after.cards.map((c) => c.id)).not.toContain(card.id)
    // Only "other" has seen this card since the first queue
    const states = await prisma.lingoCardState.findMany({
      where: { cardId: card.id },
      orderBy: { createdAt: 'desc' },
    })
    const state = states[0]!
    expect(state.state).toBe(2) // Review: counts as learned
    expect(state.due.getTime()).toBeGreaterThan(Date.now() + 3_650 * 86_400_000)

    await as(other).post(`/cards/${randomUUID()}/known`).expect(404)
  })
})
