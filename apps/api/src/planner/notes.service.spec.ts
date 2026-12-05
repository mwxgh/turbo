import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { NotesService } from './notes.service'

const userId = '11111111-1111-4111-8111-111111111111'

describe('NotesService', () => {
  let notes: NotesService
  const model = () => ({
    findMany: vi.fn().mockResolvedValue([]),
    count: vi.fn().mockResolvedValue(0),
    create: vi.fn(),
  })
  const prisma = { plannerNote: model() }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [NotesService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    notes = moduleRef.get(NotesService)
  })

  it('lists the owner’s notes, pinned first, filtered and searched', async () => {
    await notes.list(userId, {
      page: 1,
      pageSize: 20,
      keyword: 'plan',
      filter: { tag: 'Ý tưởng' },
    })
    expect(prisma.plannerNote.findMany).toHaveBeenCalledWith({
      where: {
        AND: [
          { tag: { equals: 'Ý tưởng', mode: 'insensitive' } },
          {
            OR: [
              { title: { contains: 'plan', mode: 'insensitive' } },
              { body: { contains: 'plan', mode: 'insensitive' } },
            ],
          },
        ],
        userId,
      },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }],
      skip: 0,
      take: 20,
    })
  })
})
