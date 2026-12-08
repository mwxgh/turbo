import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { PlannerAgendaSource } from './planner.agenda.js'

describe('PlannerAgendaSource', () => {
  let source: PlannerAgendaSource
  const prisma = {
    plannerTask: { count: vi.fn(), groupBy: vi.fn() },
    plannerHabit: { count: vi.fn(), groupBy: vi.fn() },
    plannerHabitCheck: { count: vi.fn() },
  }
  const now = new Date('2026-12-04T03:00:00Z')

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlannerAgendaSource,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()
    source = moduleRef.get(PlannerAgendaSource)
  })

  it('counts today’s open tasks and unticked habits', async () => {
    prisma.plannerTask.count.mockResolvedValueOnce(4).mockResolvedValueOnce(1)
    prisma.plannerHabit.count.mockResolvedValue(2)
    prisma.plannerHabitCheck.count.mockResolvedValue(2)
    expect(await source.today('u1', now)).toEqual([
      expect.objectContaining({
        key: 'planner:tasks',
        title: '3 việc hôm nay',
        short: '3 việc',
        done: false,
        progress: { done: 1, total: 4 },
      }),
      expect.objectContaining({
        key: 'planner:habits',
        title: 'Đã tích đủ thói quen',
        done: true,
      }),
    ])
    expect(prisma.plannerTask.count).toHaveBeenCalledWith({
      where: { userId: 'u1', date: new Date('2026-12-04T00:00:00Z') },
    })
  })

  it('leaves out what the user does not use', async () => {
    prisma.plannerTask.count.mockResolvedValue(0)
    prisma.plannerHabit.count.mockResolvedValue(0)
    prisma.plannerHabitCheck.count.mockResolvedValue(0)
    expect(await source.today('u1', now)).toEqual([])
  })
})
