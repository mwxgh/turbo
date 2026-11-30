import { BadRequestException } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { AdminLearnService } from './admin-learn.service'

const ID = '11111111-1111-4111-8111-111111111111'
const lesson = { slug: 'intro', title: 'Intro' }

describe('AdminLearnService', () => {
  let service: AdminLearnService
  const prisma = {
    studioTrack: { create: vi.fn(), update: vi.fn(), count: vi.fn() },
    studioTrackLanguage: { deleteMany: vi.fn(), createMany: vi.fn() },
    studioLesson: { create: vi.fn(), update: vi.fn() },
    studioRoadmap: { update: vi.fn() },
    $transaction: vi.fn(),
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    )
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminLearnService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()
    service = moduleRef.get(AdminLearnService)
  })

  describe('framework languages', () => {
    const LANG_A = '22222222-2222-4222-8222-222222222222'
    const LANG_B = '33333333-3333-4333-8333-333333333333'
    const framework = {
      slug: 'nextjs',
      title: 'Next.js',
      category: 'FRAMEWORK',
    } as const

    it('links a framework to its languages in the order sent', async () => {
      prisma.studioTrack.update.mockResolvedValue({
        id: ID,
        category: 'FRAMEWORK',
      })
      prisma.studioTrack.count.mockResolvedValue(2)

      await service.updateTrack(ID, {
        ...framework,
        languageIds: [LANG_B, LANG_A, LANG_B],
      })

      expect(prisma.studioTrack.update).toHaveBeenCalledWith({
        where: { id: ID },
        data: framework,
      })
      expect(prisma.studioTrack.count).toHaveBeenCalledWith({
        where: { id: { in: [LANG_B, LANG_A] }, category: 'LANGUAGE' },
      })
      expect(prisma.studioTrackLanguage.createMany).toHaveBeenCalledWith({
        data: [
          { frameworkId: ID, languageId: LANG_B, order: 0 },
          { frameworkId: ID, languageId: LANG_A, order: 1 },
        ],
      })
    })

    it('keeps the stored languages when none are sent', async () => {
      prisma.studioTrack.update.mockResolvedValue({
        id: ID,
        category: 'FRAMEWORK',
      })
      await service.updateTrack(ID, framework)
      expect(prisma.studioTrackLanguage.deleteMany).toHaveBeenCalledWith({
        where: { languageId: ID },
      })
      expect(prisma.studioTrackLanguage.createMany).not.toHaveBeenCalled()
    })

    it('refuses a language that is not a LANGUAGE track', async () => {
      prisma.studioTrack.create.mockResolvedValue({
        id: ID,
        category: 'FRAMEWORK',
      })
      prisma.studioTrack.count.mockResolvedValue(1)
      await expect(
        service.createTrack({ ...framework, languageIds: [LANG_A, LANG_B] }),
      ).rejects.toBeInstanceOf(BadRequestException)
      expect(prisma.studioTrackLanguage.createMany).not.toHaveBeenCalled()
    })

    it('refuses languages on a track that is not a framework, and unlinks it', async () => {
      prisma.studioTrack.update.mockResolvedValue({ id: ID, category: 'TOOL' })
      await expect(
        service.updateTrack(ID, {
          ...framework,
          category: 'TOOL',
          languageIds: [LANG_A],
        }),
      ).rejects.toBeInstanceOf(BadRequestException)

      await service.updateTrack(ID, { ...framework, category: 'TOOL' })
      expect(prisma.studioTrackLanguage.deleteMany).toHaveBeenCalledWith({
        where: { frameworkId: ID },
      })
    })
  })

  it('creates a lesson with its quiz in order', async () => {
    await service.createLesson(ID, {
      ...lesson,
      questions: [{ prompt: 'Q?', choices: ['a', 'b'], answer: 1 }],
    })
    expect(prisma.studioLesson.create).toHaveBeenCalledWith({
      data: {
        ...lesson,
        trackId: ID,
        questions: {
          create: [{ prompt: 'Q?', choices: ['a', 'b'], answer: 1, order: 0 }],
        },
      },
    })
  })

  it('replaces the quiz only when questions are sent', async () => {
    await service.updateLesson(ID, lesson)
    expect(prisma.studioLesson.update).toHaveBeenLastCalledWith({
      where: { id: ID },
      data: lesson,
    })
    await service.updateLesson(ID, { ...lesson, questions: [] })
    expect(prisma.studioLesson.update).toHaveBeenLastCalledWith({
      where: { id: ID },
      data: { ...lesson, questions: { deleteMany: {}, create: [] } },
    })
  })

  it('refuses an answer outside the choices', () => {
    expect(() =>
      service.createLesson(ID, {
        ...lesson,
        questions: [{ prompt: 'Q?', choices: ['a', 'b'], answer: 2 }],
      }),
    ).toThrow(BadRequestException)
    expect(prisma.studioLesson.create).not.toHaveBeenCalled()
  })

  it('replaces roadmap steps in the order sent', async () => {
    await service.updateRoadmap(ID, {
      slug: 'web',
      title: 'Web',
      steps: [{ title: 'HTML' }, { title: 'CSS', trackId: null }],
    })
    expect(prisma.studioRoadmap.update).toHaveBeenCalledWith({
      where: { id: ID },
      data: {
        slug: 'web',
        title: 'Web',
        steps: {
          deleteMany: {},
          create: [
            { title: 'HTML', order: 0 },
            { title: 'CSS', trackId: null, order: 1 },
          ],
        },
      },
    })
  })
})
