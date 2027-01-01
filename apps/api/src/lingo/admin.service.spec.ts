import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Prisma } from '@repo/db'
import { PrismaService } from '@repo/db/nest'

import { AdminService } from './admin.service'

describe('AdminService.dashboard', () => {
  let service: AdminService
  const prisma = {
    lingoItem: { groupBy: vi.fn() },
    lingoTest: { groupBy: vi.fn() },
    lingoLesson: { groupBy: vi.fn() },
    lingoAttempt: { findMany: vi.fn() },
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [AdminService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    service = moduleRef.get(AdminService)
  })

  it('counts content per status, active learners and attempts per day', async () => {
    // 12:00 on 2026-11-18 in Vietnam
    const now = new Date('2026-11-18T05:00:00Z')
    const count = (status: string, n: number) => ({
      status,
      _count: { _all: n },
    })
    prisma.lingoItem.groupBy.mockResolvedValue([
      count('DRAFT', 4),
      count('PUBLISHED', 10),
    ])
    prisma.lingoTest.groupBy.mockResolvedValue([count('PUBLISHED', 2)])
    prisma.lingoLesson.groupBy.mockResolvedValue([])
    prisma.lingoAttempt.findMany.mockResolvedValue([
      { userId: 'u1', submittedAt: new Date('2026-11-18T01:00:00Z') },
      { userId: 'u1', submittedAt: new Date('2026-11-17T01:00:00Z') },
      { userId: 'u2', submittedAt: new Date('2026-11-17T02:00:00Z') },
      // Before the chart's first day (the query keeps a day of slack)
      { userId: 'u3', submittedAt: new Date('2026-11-04T01:00:00Z') },
    ])

    const dashboard = await service.dashboard('TOEIC_LR', now)

    expect(prisma.lingoLesson.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { module: { exam: 'TOEIC_LR' } } }),
    )
    expect(dashboard.items).toEqual({
      DRAFT: 4,
      NEEDS_REVIEW: 0,
      PUBLISHED: 10,
      REJECTED: 0,
    })
    expect(dashboard.tests.PUBLISHED).toBe(2)
    expect(dashboard.lessons.DRAFT).toBe(0)
    expect(dashboard.activeLearners).toBe(2)
    expect(dashboard.activity).toHaveLength(14)
    expect(dashboard.activity.slice(-2)).toEqual([
      { date: '2026-11-17', count: 2 },
      { date: '2026-11-18', count: 1 },
    ])
  })

  it('rejects an unknown exam', async () => {
    await expect(service.dashboard('NOPE')).rejects.toThrow('Unknown exam')
  })
})

describe('AdminService.storeItems', () => {
  const p5 = (text: string) => ({
    difficulty: 'EASY',
    questions: [
      { text, options: ['work', 'works', 'working', 'to work'], answer: 1 },
    ],
  })

  it('counts an item a parallel run stored first as a duplicate, keeping the rest', async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce({ id: 'i1' })
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      )
      .mockResolvedValueOnce({ id: 'i3' })
    const prisma = {
      lingoItem: { findMany: vi.fn().mockResolvedValue([]), create },
    }
    const service = new AdminService(prisma as unknown as PrismaService)

    const result = await service.storeItems(
      'b1',
      'TOEIC_LR',
      'P5',
      [p5('She ------- here.'), p5('He ------- there.'), p5('We ------- now.')],
      () => 'DRAFT',
    )

    expect(result).toMatchObject({
      ids: ['i1', 'i3'],
      succeeded: 2,
      duplicates: 1,
    })
  })
})
