import { NotFoundException } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { ArkModel } from './ark-model'
import { DailyService } from './daily.service'
import { LessonsService } from './lessons.service'
import { PracticeService } from './practice.service'
import { VocabService } from './vocab.service'

const EXAM = 'EN_BASIC'

describe('DailyService', () => {
  let service: DailyService
  const prisma = {
    lingoDailySession: {
      findUnique: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    lingoCardState: { findMany: vi.fn(), count: vi.fn() },
    lingoItem: { groupBy: vi.fn() },
    lingoAnswer: { findMany: vi.fn() },
  }
  const vocab = { queue: vi.fn() }
  const practices = { start: vi.fn(), startQuestions: vi.fn() }
  const lessons = { list: vi.fn() }
  const model = { enabled: true, complete: vi.fn() }

  const card = (id: string, isNew: boolean) => ({ id, deckId: 'd', isNew })
  const answer = (
    questionId: string,
    correct: boolean,
    answeredAt: string,
  ) => ({
    questionId,
    correct,
    answeredAt: new Date(answeredAt),
    question: { item: { part: 'GRAMMAR' } },
  })

  beforeEach(async () => {
    vi.resetAllMocks()
    vi.useFakeTimers({ now: new Date('2026-12-30T03:00:00Z') })
    model.enabled = true
    prisma.lingoDailySession.findUnique.mockResolvedValue(null)
    prisma.lingoCardState.findMany.mockResolvedValue([])
    prisma.lingoCardState.count.mockResolvedValue(0)
    prisma.lingoItem.groupBy.mockResolvedValue([
      { part: 'READING' },
      { part: 'LISTENING' },
    ])
    prisma.lingoAnswer.findMany.mockResolvedValue([])
    vocab.queue.mockResolvedValue({ cards: [] })
    lessons.list.mockResolvedValue({ modules: [] })
    const moduleRef = await Test.createTestingModule({
      providers: [
        DailyService,
        { provide: PrismaService, useValue: prisma },
        { provide: VocabService, useValue: vocab },
        { provide: PracticeService, useValue: practices },
        { provide: LessonsService, useValue: lessons },
        { provide: ArkModel, useValue: model },
      ],
    }).compile()
    service = moduleRef.get(DailyService)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('takes due cards first, then at most 6 new ones in deck order', async () => {
    const fresh = Array.from({ length: 9 }, (_, i) => card(`n${i}`, true))
    vocab.queue.mockResolvedValue({
      cards: [...fresh].reverse().concat(card('due1', false)),
    })
    const { cards } = await service.plan('u1', EXAM)
    expect(cards.map((c) => c.id)).toEqual([
      'due1',
      ...['n0', 'n1', 'n2', 'n3', 'n4', 'n5'],
    ])
  })

  it('leaves out steps without content, and keeps finished ones', async () => {
    prisma.lingoItem.groupBy.mockResolvedValue([])
    prisma.lingoDailySession.findUnique.mockResolvedValue({ steps: ['WORDS'] })
    const { steps } = await service.plan('u1', EXAM)
    expect(steps).toEqual([{ id: 'WORDS', done: true }])
    expect(vocab.queue).not.toHaveBeenCalled()
  })

  it('switches between listening and reading from day to day', async () => {
    const first = (await service.plan('u1', EXAM)).input
    vi.setSystemTime(new Date('2026-12-31T03:00:00Z'))
    const second = (await service.plan('u1', EXAM)).input
    expect([first, second].sort()).toEqual(['LISTENING', 'READING'])
  })

  it('redoes 2 mistakes of earlier days, not those of today', async () => {
    prisma.lingoAnswer.findMany.mockResolvedValue([
      answer('today', false, '2026-12-30T02:00:00Z'),
      answer('fixed', true, '2026-12-29T02:00:00Z'),
      answer('q1', false, '2026-12-28T02:00:00Z'),
      answer('q2', false, '2026-12-27T02:00:00Z'),
      answer('q3', false, '2026-12-26T02:00:00Z'),
    ])
    await service.practice('u1', EXAM, 'FIX')
    expect(practices.startQuestions).toHaveBeenCalledWith(
      'u1',
      EXAM,
      ['GRAMMAR'],
      ['q1', 'q2'],
    )
  })

  it('practises the next lesson when there is no mistake', async () => {
    const practice = { part: 'GRAMMAR', skillTag: 'a1.nouns' }
    lessons.list.mockResolvedValue({
      modules: [
        {
          lessons: [
            { id: 'l1', title: 'L1', practice, progress: { done: true } },
            { id: 'l2', title: 'L2', practice, progress: null },
          ],
        },
      ],
    })
    expect((await service.plan('u1', EXAM)).fix).toMatchObject({
      mistakes: 0,
      lesson: { id: 'l2' },
    })
    await service.practice('u1', EXAM, 'FIX')
    expect(practices.start).toHaveBeenCalledWith('u1', {
      exam: EXAM,
      ...practice,
      count: 3,
    })
  })

  it('returns the correction of the model', async () => {
    const feedback = { corrected: 'I am tired.', notes: ['Cần "am".'] }
    model.complete.mockResolvedValue(`\`\`\`json\n${JSON.stringify(feedback)}`)
    expect(await service.write('u1', EXAM, 'I tired.')).toEqual({ feedback })
  })

  it('keeps the writing when the model fails or answers something else', async () => {
    model.complete.mockRejectedValueOnce(new Error('boom'))
    expect(await service.write('u1', EXAM, 'I tired.')).toEqual({
      feedback: null,
    })
    model.complete.mockResolvedValueOnce('{"text": "no"}')
    expect(await service.write('u1', EXAM, 'I tired.')).toEqual({
      feedback: null,
    })
    expect(prisma.lingoDailySession.update).toHaveBeenCalledTimes(2)
  })

  it('has no session for an exam', async () => {
    await expect(service.plan('u1', 'TOEIC_LR')).rejects.toThrow(
      NotFoundException,
    )
  })
})
