import { Test } from '@nestjs/testing'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { VocabService } from './vocab.service'

describe('VocabService.queue', () => {
  let service: VocabService
  const ids = Array.from({ length: 12 }, (_, i) => `card-${i}`)
  const card = (id: string) => ({ id, term: id, deckId: 'd1' })
  const prisma = {
    lingoCardState: {
      findMany: vi.fn(),
      count: vi.fn(() => Promise.resolve(0)),
    },
    lingoCard: {
      findMany: vi.fn(
        (args: { where: { id?: { in: string[] } }; select?: object }) =>
          Promise.resolve(
            args.select
              ? ids.slice(2).map((id) => ({ id }))
              : (args.where.id?.in ?? []).map(card),
          ),
      ),
    },
    lingoGoal: {
      findUnique: vi.fn(() => Promise.resolve({ newCardsPerDay: 4 })),
    },
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    vi.useFakeTimers({ now: new Date('2026-12-07T03:00:00Z') })
    prisma.lingoCardState.findMany.mockResolvedValue(
      ['card-0', 'card-1'].map((id) => ({
        state: 2,
        lastReview: new Date('2026-12-05T03:00:00Z'),
        card: card(id),
      })),
    )
    const moduleRef = await Test.createTestingModule({
      providers: [VocabService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    service = moduleRef.get(VocabService)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('picks new cards at random and mixes them with the due ones, the same all day', async () => {
    const first = await service.queue('u1', 'TOEIC_LR')
    const order = first.cards.map((c) => c.id)
    expect(order).toHaveLength(6)
    expect(order).toEqual(expect.arrayContaining(['card-0', 'card-1']))
    const fresh = first.cards.filter((c) => c.isNew).map((c) => c.id)
    expect(fresh).toHaveLength(4)
    // Not simply the first unseen cards of the deck, nor due-first
    expect(fresh.sort()).not.toEqual(['card-2', 'card-3', 'card-4', 'card-5'])
    expect(order.slice(0, 2)).not.toEqual(['card-0', 'card-1'])

    const again = await service.queue('u1', 'TOEIC_LR')
    expect(again.cards.map((c) => c.id)).toEqual(order)

    vi.setSystemTime(new Date('2026-12-08T03:00:00Z'))
    prisma.lingoCardState.findMany.mockResolvedValueOnce(
      ['card-0', 'card-1'].map((id) => ({
        state: 2,
        lastReview: new Date('2026-12-05T03:00:00Z'),
        card: card(id),
      })),
    )
    const tomorrow = await service.queue('u1', 'TOEIC_LR')
    expect(tomorrow.cards.map((c) => c.id)).not.toEqual(order)
  })

  it('takes the next new cards in deck order in a course', async () => {
    const { cards } = await service.queue('u1', 'EN_BASIC')
    expect(
      cards
        .filter((c) => c.isNew)
        .map((c) => c.id)
        .sort(),
    ).toEqual(['card-2', 'card-3', 'card-4', 'card-5'])
  })

  it('puts a card reviewed today and due again ("Khó") last, so a reload does not show it first', async () => {
    prisma.lingoCardState.findMany.mockResolvedValue([
      {
        state: 1,
        lastReview: new Date('2026-12-07T02:55:00Z'),
        card: card('card-0'),
      },
      {
        state: 2,
        lastReview: new Date('2026-12-05T03:00:00Z'),
        card: card('card-1'),
      },
    ])
    const { cards } = await service.queue('u1', 'TOEIC_LR')
    expect(cards.at(-1)).toMatchObject({ id: 'card-0', isNew: false })
  })

  it('counts only this exam’s new cards of today against its daily goal', async () => {
    await service.newAllowance('u1', 'TOEIC_LR')
    expect(prisma.lingoCardState.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        card: { deck: expect.objectContaining({ exam: 'TOEIC_LR' }) },
      }),
    })
  })
})
