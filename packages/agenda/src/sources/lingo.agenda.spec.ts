import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { LingoAgendaSource } from './lingo.agenda.js'

describe('LingoAgendaSource', () => {
  let source: LingoAgendaSource
  const prisma = { lingoCardState: { count: vi.fn(), groupBy: vi.fn() } }
  const now = new Date('2026-12-04T03:00:00Z')
  /** due by now, reviewed today and not due again */
  const counts = (due: number, reviewed: number) =>
    prisma.lingoCardState.count
      .mockResolvedValueOnce(due)
      .mockResolvedValueOnce(reviewed)

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        LingoAgendaSource,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()
    source = moduleRef.get(LingoAgendaSource)
  })

  it('asks for the cards due before midnight until none is left', async () => {
    counts(32, 8)
    expect(await source.today('u1', now)).toEqual([
      {
        app: 'lingo',
        key: 'lingo:review',
        title: '32 thẻ từ vựng cần ôn',
        short: '32 thẻ',
        href: '/lingo/review',
        done: false,
        progress: { done: 8, total: 40 },
      },
    ])
    // Due as the review page serves them; a card done today and due again counts once
    expect(prisma.lingoCardState.count).toHaveBeenNthCalledWith(1, {
      where: { userId: 'u1', due: { lte: now } },
    })
    expect(prisma.lingoCardState.count).toHaveBeenNthCalledWith(2, {
      where: {
        userId: 'u1',
        lastReview: { gte: new Date('2026-12-03T17:00:00Z') },
        due: { gt: now },
      },
    })
    counts(0, 40)
    expect(await source.today('u1', now)).toMatchObject([
      { title: 'Đã ôn 40 thẻ từ vựng', done: true },
    ])
  })

  it('says nothing to who has no cards today', async () => {
    counts(0, 0)
    expect(await source.today('u1', now)).toEqual([])
  })

  it('names the users with cards due today', async () => {
    prisma.lingoCardState.groupBy.mockResolvedValue([{ userId: 'u1' }])
    await expect(source.users(now)).resolves.toEqual(['u1'])
  })
})
