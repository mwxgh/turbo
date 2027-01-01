import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { LearnService, quizPassed } from './learn.service'
import { nextReview } from './review'

const USER = '11111111-1111-4111-8111-111111111111'
const LESSON = '22222222-2222-4222-8222-222222222222'
const questions = [
  { id: 'q1', answer: 0, explanation: 'a' },
  { id: 'q2', answer: 1, explanation: 'b' },
  { id: 'q3', answer: 2, explanation: 'c' },
]

describe('LearnService', () => {
  let service: LearnService
  const prisma = {
    studioTrack: { findMany: vi.fn(), findFirst: vi.fn() },
    studioLesson: { findFirst: vi.fn(), findUniqueOrThrow: vi.fn() },
    studioRoadmap: { findMany: vi.fn(), findFirst: vi.fn() },
    studioProgress: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      count: vi.fn(),
    },
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    prisma.studioProgress.upsert.mockImplementation(
      ({ create }: { create: object }) => Promise.resolve(create),
    )
    const moduleRef = await Test.createTestingModule({
      providers: [LearnService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    service = moduleRef.get(LearnService)
  })

  it('passes a quiz from 70% right answers', () => {
    expect(quizPassed(2, 3)).toBe(false)
    expect(quizPassed(7, 10)).toBe(true)
    expect(quizPassed(0, 0)).toBe(false)
  })

  it('counts finished lessons per track', async () => {
    prisma.studioTrack.findMany.mockResolvedValue([
      {
        id: 't1',
        slug: 'ts',
        lessons: [
          { id: 'a', level: 'BASIC' },
          { id: 'b', level: 'ADVANCED' },
          { id: 'c', level: 'BASIC' },
        ],
        languages: [],
      },
      {
        id: 't2',
        slug: 'next',
        lessons: [],
        languages: [{ language: { slug: 'ts', title: 'TypeScript' } }],
      },
    ])
    prisma.studioProgress.findMany.mockResolvedValue([{ lessonId: 'b' }])

    await expect(service.tracks(USER)).resolves.toEqual([
      {
        id: 't1',
        slug: 'ts',
        languages: [],
        lessons: 3,
        done: 1,
        // Easiest first, only the levels the track has
        levels: [
          { level: 'BASIC', lessons: 2, done: 0 },
          { level: 'ADVANCED', lessons: 1, done: 1 },
        ],
      },
      {
        id: 't2',
        slug: 'next',
        languages: [{ slug: 'ts', title: 'TypeScript' }],
        lessons: 0,
        done: 0,
        levels: [],
      },
    ])
    expect(prisma.studioProgress.findMany).toHaveBeenCalledWith({
      where: {
        userId: USER,
        lessonId: { in: ['a', 'b', 'c'] },
        completedAt: { not: null },
      },
      select: { lessonId: true },
    })
  })

  it('gives a track its languages in link order and the frameworks written in it', async () => {
    const card = (id: string, slug: string, languages: string[] = []) => ({
      id,
      slug,
      lessons: [],
      languages: languages.map((l) => ({ language: { slug: l, title: l } })),
    })
    prisma.studioTrack.findFirst.mockResolvedValue({
      id: 'next',
      slug: 'nextjs',
      lessons: [],
      languages: [{ languageId: 'ts' }, { languageId: 'js' }],
    })
    prisma.studioProgress.findMany.mockResolvedValue([])
    // Category order (js before ts): the link order wins
    prisma.studioTrack.findMany.mockResolvedValue([
      card('js', 'javascript'),
      card('ts', 'typescript'),
    ])

    const track = await service.track(USER, 'nextjs')
    expect(track.languages.map((t) => t.slug)).toEqual([
      'typescript',
      'javascript',
    ])
    expect(track.frameworks).toEqual([])
    expect(track).not.toHaveProperty('languages.0.languageId')
    expect(prisma.studioTrack.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { frameworks: { some: { frameworkId: 'next' } } },
            { languages: { some: { languageId: 'next' } } },
          ],
          status: 'PUBLISHED',
        },
      }),
    )

    prisma.studioTrack.findFirst.mockResolvedValue({
      id: 'ts',
      slug: 'typescript',
      lessons: [],
      languages: [],
    })
    prisma.studioTrack.findMany.mockResolvedValue([
      card('nest', 'nestjs', ['typescript']),
      card('next', 'nextjs', ['typescript', 'javascript']),
    ])
    const language = await service.track(USER, 'typescript')
    expect(language.languages).toEqual([])
    expect(language.frameworks.map((t) => t.slug)).toEqual(['nestjs', 'nextjs'])
  })

  it('links the previous and next lesson, and 404s an unknown one', async () => {
    prisma.studioTrack.findFirst.mockResolvedValue({
      id: 't1',
      slug: 'ts',
      title: 'TypeScript',
      category: 'LANGUAGE',
      lessons: [
        { id: 'a', slug: 'intro', title: 'Intro', minutes: 10 },
        { id: 'b', slug: 'types', title: 'Types', minutes: 15 },
        { id: 'c', slug: 'generics', title: 'Generics', minutes: 20 },
      ],
    })
    prisma.studioLesson.findUniqueOrThrow.mockResolvedValue({
      id: 'b',
      slug: 'types',
      questions: [],
    })
    prisma.studioProgress.findUnique.mockResolvedValue(null)
    prisma.studioProgress.findMany.mockResolvedValue([{ lessonId: 'a' }])

    await expect(service.lesson(USER, 'ts', 'types')).resolves.toMatchObject({
      id: 'b',
      track: { slug: 'ts', title: 'TypeScript' },
      done: false,
      previous: { slug: 'intro', title: 'Intro' },
      next: { slug: 'generics', title: 'Generics' },
      position: 2,
      count: 3,
      minutesLeft: 35,
    })
    await expect(service.lesson(USER, 'ts', 'nope')).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('grades a quiz, finishes the lesson when passed', async () => {
    prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
    prisma.studioProgress.findUnique.mockResolvedValue(null)

    const result = await service.submitQuiz(USER, LESSON, [0, 1, 2])

    expect(result).toMatchObject({
      score: 3,
      total: 3,
      passed: true,
      done: true,
    })
    expect(result.results[1]).toEqual({
      id: 'q2',
      chosen: 1,
      answer: 1,
      correct: true,
      explanation: 'b',
    })
    // Finished now: first review tomorrow
    expect(prisma.studioProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          reviewStage: 0,
          reviewAt: expect.any(Date) as Date,
        }) as object,
      }),
    )
  })

  it('keeps the best score and an earlier completion', async () => {
    prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
    const completedAt = new Date('2026-11-01')
    prisma.studioProgress.findUnique.mockResolvedValue({
      completedAt,
      quizScore: 3,
      quizTotal: 3,
    })

    const result = await service.submitQuiz(USER, LESSON, [1, 0, 0])

    expect(result).toMatchObject({ score: 0, passed: false, done: true })
    expect(prisma.studioProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { completedAt, quizScore: 3, quizTotal: 3 },
      }),
    )
  })

  it('refuses a quiz with the wrong number of answers or none to take', async () => {
    prisma.studioLesson.findFirst.mockResolvedValueOnce({
      id: LESSON,
      questions,
    })
    await expect(service.submitQuiz(USER, LESSON, [0])).rejects.toBeInstanceOf(
      BadRequestException,
    )
    prisma.studioLesson.findFirst.mockResolvedValueOnce({
      id: LESSON,
      questions: [],
    })
    await expect(service.submitQuiz(USER, LESSON, [])).rejects.toBeInstanceOf(
      BadRequestException,
    )
    prisma.studioLesson.findFirst.mockResolvedValueOnce(null)
    await expect(service.setDone(USER, LESSON, true)).rejects.toBeInstanceOf(
      NotFoundException,
    )
  })

  it('keeps the first finish date when a done lesson is marked done again', async () => {
    const finished = new Date('2026-11-01T08:00:00Z')
    prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
    prisma.studioProgress.findUnique.mockResolvedValueOnce({
      completedAt: finished,
    })
    await expect(service.setDone(USER, LESSON, true)).resolves.toMatchObject({
      completedAt: finished,
    })
    prisma.studioProgress.findUnique.mockResolvedValueOnce(null)
    const first = await service.setDone(USER, LESSON, true)
    expect(first.completedAt).toBeInstanceOf(Date)
    expect(first).toMatchObject({ reviewStage: 0 })
    await expect(service.setDone(USER, LESSON, false)).resolves.toMatchObject({
      completedAt: null,
      reviewAt: null,
    })
  })

  it('counts roadmap progress over published tracks only', async () => {
    prisma.studioRoadmap.findMany.mockResolvedValue([
      {
        slug: 'backend',
        title: 'Backend',
        summary: '',
        steps: [
          {
            track: { status: 'PUBLISHED', lessons: [{ id: 'a' }, { id: 'b' }] },
          },
          { track: { status: 'DRAFT', lessons: [{ id: 'c' }] } },
          { track: null },
        ],
      },
    ])
    prisma.studioProgress.findMany.mockResolvedValue([{ lessonId: 'a' }])

    await expect(service.roadmaps(USER)).resolves.toEqual([
      {
        slug: 'backend',
        title: 'Backend',
        summary: '',
        steps: 3,
        lessons: 2,
        done: 1,
      },
    ])
  })

  it('gives each roadmap lesson its state, counting published tracks only', async () => {
    prisma.studioRoadmap.findFirst.mockResolvedValue({
      slug: 'backend',
      title: 'Backend',
      summary: '',
      steps: [
        {
          id: 's1',
          title: 'Ngôn ngữ',
          description: '',
          track: {
            slug: 'ts',
            title: 'TypeScript',
            category: 'LANGUAGE',
            status: 'PUBLISHED',
            lessons: [
              { id: 'a', slug: 'a', title: 'A', minutes: 10 },
              { id: 'b', slug: 'b', title: 'B', minutes: 10 },
              { id: 'c', slug: 'c', title: 'C', minutes: 10 },
            ],
          },
        },
        {
          id: 's2',
          title: 'Nháp',
          description: '',
          track: {
            slug: 'x',
            title: 'X',
            category: 'TOOL',
            status: 'DRAFT',
            lessons: [{ id: 'd', slug: 'd', title: 'D' }],
          },
        },
      ],
    })
    prisma.studioProgress.findMany.mockResolvedValue([
      { lessonId: 'a', completedAt: new Date() },
      { lessonId: 'b', completedAt: null },
    ])

    const roadmap = await service.roadmap(USER, 'backend')

    expect(roadmap.steps[0]!.track).toEqual({
      slug: 'ts',
      title: 'TypeScript',
      category: 'LANGUAGE',
      lessons: 3,
      done: 1,
      items: [
        { slug: 'a', title: 'A', minutes: 10, state: 'done' },
        { slug: 'b', title: 'B', minutes: 10, state: 'started' },
        { slug: 'c', title: 'C', minutes: 10, state: 'todo' },
      ],
    })
    expect(roadmap.steps[1]!.track).toBeNull()
    expect(prisma.studioProgress.findMany).toHaveBeenCalledWith({
      where: { userId: USER, lessonId: { in: ['a', 'b', 'c'] } },
      select: { lessonId: true, completedAt: true },
    })
  })

  describe('dashboard', () => {
    // 12:00 on 2026-11-18 in Vietnam
    const now = new Date('2026-11-18T05:00:00Z')
    const at = (iso: string) => new Date(iso)

    beforeEach(() => {
      prisma.studioTrack.findMany.mockResolvedValue([
        {
          id: 't1',
          slug: 'ts',
          lessons: [{ id: 'a' }, { id: 'b' }],
          languages: [],
        },
        { id: 't2', slug: 'go', lessons: [{ id: 'c' }], languages: [] },
        { id: 't3', slug: 'empty', lessons: [], languages: [] },
      ])
      prisma.studioRoadmap.findMany.mockResolvedValue([
        {
          slug: 'todo',
          title: 'Todo',
          summary: '',
          steps: [{ track: { status: 'PUBLISHED', lessons: [{ id: 'c' }] } }],
        },
        {
          slug: 'mini',
          title: 'Mini',
          summary: '',
          steps: [{ track: { status: 'PUBLISHED', lessons: [{ id: 'a' }] } }],
        },
      ])
      prisma.studioProgress.count.mockResolvedValue(2)
      prisma.studioProgress.findFirst.mockResolvedValue(null)
    })

    it('sums lessons, counts reviews due and lessons finished per day', async () => {
      prisma.studioProgress.findMany.mockImplementation(
        ({ select }: { select: Record<string, unknown> }) =>
          Promise.resolve(
            'lessonId' in select
              ? [{ lessonId: 'a' }, { lessonId: 'b' }]
              : 'updatedAt' in select
                ? [
                    // finished on the 16th, touched on the 17th, opened today
                    {
                      completedAt: at('2026-11-16T02:00:00Z'),
                      updatedAt: at('2026-11-17T04:00:00Z'),
                    },
                    {
                      completedAt: null,
                      updatedAt: at('2026-11-18T01:00:00Z'),
                    },
                  ]
                : [
                    { completedAt: at('2026-11-18T01:00:00Z') },
                    { completedAt: at('2026-11-17T03:00:00Z') },
                    { completedAt: at('2026-11-17T04:00:00Z') },
                  ],
          ),
      )

      const dashboard = await service.dashboard(USER, now)

      expect(dashboard.next).toBeNull()
      expect(dashboard.review).toEqual({ due: 2 })
      expect(dashboard.lessons).toEqual({ done: 2, total: 3 })
      expect(dashboard.activity).toHaveLength(14)
      expect(dashboard.activity.slice(-2)).toEqual([
        { date: '2026-11-17', count: 2 },
        { date: '2026-11-18', count: 1 },
      ])
      expect(dashboard.streak).toMatchObject({
        current: 3,
        best: 3,
        studiedToday: true,
        idleDays: 0,
      })
      expect(dashboard.streak.week.filter((d) => d.studied)).toHaveLength(3)
      // Started roadmaps first
      expect(dashboard.roadmaps.map((r) => r.slug)).toEqual(['mini', 'todo'])
      // Reviews due: finished lessons with a quiz whose review date has come
      expect(prisma.studioProgress.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          userId: USER,
          reviewAt: { lte: now },
        }) as object,
      })
    })

    it('points at the first unfinished lesson of the roadmap the learner is on', async () => {
      prisma.studioProgress.findMany.mockResolvedValue([])
      prisma.studioProgress.findFirst.mockResolvedValue({
        lesson: { track: { slug: 'ts' } },
      })
      prisma.studioRoadmap.findFirst
        .mockResolvedValueOnce({ slug: 'web' })
        .mockResolvedValueOnce({
          slug: 'web',
          title: 'Web',
          summary: '',
          steps: [
            {
              id: 's1',
              title: 'Ngôn ngữ',
              description: '',
              track: {
                slug: 'ts',
                title: 'TypeScript',
                category: 'LANGUAGE',
                status: 'PUBLISHED',
                lessons: [
                  { id: 'a', slug: 'a', title: 'A', minutes: 10 },
                  { id: 'b', slug: 'b', title: 'B', minutes: 15 },
                ],
              },
            },
          ],
        })
      // `a` is finished; the roadmap query asks for lessonId + completedAt
      prisma.studioProgress.findMany.mockImplementation(
        ({ select }: { select: Record<string, unknown> }) =>
          Promise.resolve(
            'lessonId' in select && 'completedAt' in select
              ? [{ lessonId: 'a', completedAt: now }]
              : [],
          ),
      )

      const { next } = await service.dashboard(USER, now)

      expect(next).toEqual({
        roadmap: { slug: 'web', title: 'Web' },
        step: 'Ngôn ngữ',
        track: { slug: 'ts', title: 'TypeScript' },
        lesson: { slug: 'b', title: 'B', minutes: 15 },
      })
    })
  })

  describe('review', () => {
    const now = new Date('2026-11-18T05:00:00Z')

    it('hands out due lessons with their questions and the next date when none is due', async () => {
      prisma.studioProgress.count.mockResolvedValue(1)
      prisma.studioProgress.findMany.mockResolvedValue([
        {
          reviewStage: 2,
          lesson: {
            id: LESSON,
            slug: 'types',
            title: 'Types',
            track: { slug: 'ts', title: 'TypeScript' },
            questions: [{ id: 'q1', prompt: 'P', choices: ['x', 'y'] }],
          },
        },
      ])
      const upcoming = new Date('2026-11-20T00:00:00Z')
      prisma.studioProgress.findFirst.mockResolvedValue({ reviewAt: upcoming })

      const review = await service.review(USER, now)

      expect(review).toEqual({
        due: 1,
        lessons: [expect.objectContaining({ id: LESSON, stage: 2 })],
        upcoming,
      })
    })

    it('moves the schedule on a pass and back to tomorrow on a fail', async () => {
      prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
      prisma.studioProgress.findUnique.mockResolvedValue({
        completedAt: new Date('2026-11-01'),
        reviewStage: 1,
      })
      prisma.studioProgress.updateMany.mockResolvedValue({ count: 1 })

      const passed = await service.submitReview(USER, LESSON, [0, 1, 2], now)
      expect(passed).toMatchObject({ passed: true, score: 3 })
      expect(passed.nextReviewAt).toEqual(nextReview(1, true, now).reviewAt)
      expect(prisma.studioProgress.updateMany).toHaveBeenLastCalledWith({
        where: { userId: USER, lessonId: LESSON, reviewStage: 1 },
        data: { reviewStage: 2, reviewAt: passed.nextReviewAt },
      })

      const failed = await service.submitReview(USER, LESSON, [1, 0, 0], now)
      expect(failed.nextReviewAt).toEqual(nextReview(1, false, now).reviewAt)
    })

    it('moves the schedule once when the same review is submitted twice', async () => {
      prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
      prisma.studioProgress.findUnique.mockResolvedValue({
        completedAt: new Date('2026-11-01'),
        reviewStage: 1,
      })
      // The first submit already moved the stage on
      prisma.studioProgress.updateMany.mockResolvedValue({ count: 0 })
      await expect(
        service.submitReview(USER, LESSON, [0, 1, 2], now),
      ).rejects.toBeInstanceOf(ConflictException)
    })

    it('refuses a lesson not finished yet', async () => {
      prisma.studioLesson.findFirst.mockResolvedValue({ id: LESSON, questions })
      prisma.studioProgress.findUnique.mockResolvedValue(null)
      await expect(
        service.submitReview(USER, LESSON, [0, 1, 2], now),
      ).rejects.toBeInstanceOf(BadRequestException)
    })
  })
})
