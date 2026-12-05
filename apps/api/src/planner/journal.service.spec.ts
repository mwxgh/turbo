import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { JournalService } from './journal.service'

const userId = '11111111-1111-4111-8111-111111111111'

describe('JournalService', () => {
  let journal: JournalService
  const model = () => ({
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
  })
  const prisma = { plannerJournalEntry: model() }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [JournalService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    journal = moduleRef.get(JournalService)
  })

  it('lists the owner’s journal by mood, newest day first', async () => {
    await journal.list(userId, {
      page: 1,
      pageSize: 10,
      filter: { mood: 'GREAT' },
    })
    expect(prisma.plannerJournalEntry.findMany).toHaveBeenCalledWith({
      where: { AND: [{ mood: { equals: 'GREAT' } }], userId },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      skip: 0,
      take: 10,
    })
  })

  it('writes a journal entry about today unless a day is given', async () => {
    // 01:00 on 2026-12-05 in Vietnam, still the 4th in UTC
    vi.useFakeTimers({ now: new Date('2026-12-04T18:00:00Z') })
    await journal.create(userId, { body: 'Good day', mood: 'GREAT' })
    expect(prisma.plannerJournalEntry.create).toHaveBeenCalledWith({
      data: {
        body: 'Good day',
        mood: 'GREAT',
        userId,
        date: new Date('2026-12-05T00:00:00Z'),
      },
    })
    vi.useRealTimers()
  })
})
