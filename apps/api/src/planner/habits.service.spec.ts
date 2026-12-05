import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { HabitsService } from './habits.service'

const userId = '11111111-1111-4111-8111-111111111111'
const id = '22222222-2222-4222-8222-222222222222'
// 10:00 on 2026-12-05 in Vietnam
const now = new Date('2026-12-05T03:00:00Z')
const day = (key: string) => new Date(`${key}T00:00:00Z`)

describe('HabitsService', () => {
  let service: HabitsService
  const prisma = {
    plannerHabit: {
      findMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    plannerHabitCheck: { createMany: vi.fn(), deleteMany: vi.fn() },
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [HabitsService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    service = moduleRef.get(HabitsService)
  })

  it('lists habits with their done days and streaks', async () => {
    prisma.plannerHabit.findMany.mockResolvedValue([
      {
        id,
        name: 'Read',
        checks: ['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04'].map(
          (key) => ({ date: day(key) }),
        ),
      },
    ])
    const [habit] = await service.list(userId, now)
    expect(prisma.plannerHabit.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId } }),
    )
    expect(habit).toEqual({
      id,
      name: 'Read',
      days: ['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04'],
      // Not ticked today yet: the run up to yesterday still counts
      streak: { current: 2, best: 2 },
    })
  })

  it('ticks a day of the owner’s habit once', async () => {
    await service.check(userId, id, '2026-12-05', now)
    expect(prisma.plannerHabit.findUniqueOrThrow).toHaveBeenCalledWith({
      where: { id, userId },
      select: { id: true },
    })
    expect(prisma.plannerHabitCheck.createMany).toHaveBeenCalledWith({
      data: [{ habitId: id, date: day('2026-12-05') }],
      skipDuplicates: true,
    })
  })

  it('refuses a day that has not come yet', async () => {
    await expect(service.check(userId, id, '2026-12-06', now)).rejects.toThrow(
      'not come yet',
    )
    expect(prisma.plannerHabitCheck.createMany).not.toHaveBeenCalled()
  })

  it('clears a day only on the owner’s habit', async () => {
    await service.uncheck(userId, id, '2026-12-04')
    expect(prisma.plannerHabitCheck.deleteMany).toHaveBeenCalledWith({
      where: { habitId: id, date: day('2026-12-04'), habit: { userId } },
    })
  })
})
