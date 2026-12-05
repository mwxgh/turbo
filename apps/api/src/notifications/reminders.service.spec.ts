import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { NotificationsService } from './notifications.service'
import { RemindersService } from './reminders.service'

describe('RemindersService', () => {
  let service: RemindersService
  const prisma = {
    lingoCardState: { groupBy: vi.fn() },
    studioProgress: { findMany: vi.fn() },
    plannerTask: { groupBy: vi.fn() },
  }
  const notifications = {
    notify: vi.fn((ids: string[]) =>
      Promise.resolve(ids.map((id) => ({ id }))),
    ),
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        RemindersService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notifications },
      ],
    }).compile()
    service = moduleRef.get(RemindersService)
  })

  it('nudges due Lingo cards and Studio streaks that end tonight, once a day', async () => {
    // 19:00 on 2026-12-04 in Vietnam
    const now = new Date('2026-12-04T12:00:00Z')
    prisma.lingoCardState.groupBy.mockResolvedValue([
      { userId: 'u1', _count: { _all: 12 } },
    ])
    prisma.studioProgress.findMany.mockResolvedValue([
      // yesterday only: at risk
      { userId: 'u2', updatedAt: new Date('2026-12-03T03:00:00Z') },
      // yesterday and today: safe
      { userId: 'u3', updatedAt: new Date('2026-12-03T03:00:00Z') },
      { userId: 'u3', updatedAt: new Date('2026-12-04T03:00:00Z') },
    ])

    await expect(service.send(now)).resolves.toEqual({ lingo: 1, studio: 1 })

    expect(notifications.notify).toHaveBeenCalledWith(
      ['u1'],
      expect.objectContaining({
        kind: 'STUDY_REMINDER',
        title: '12 thẻ từ vựng cần ôn hôm nay',
        href: '/lingo/review',
        dedupeKey: 'reminder:lingo:2026-12-04',
      }),
    )
    expect(notifications.notify).toHaveBeenCalledWith(
      ['u2'],
      expect.objectContaining({ dedupeKey: 'reminder:studio:2026-12-04' }),
    )
  })

  it('tells each planner user how many tasks of today are open, once a day', async () => {
    // 07:30 on 2026-12-05 in Vietnam
    const now = new Date('2026-12-05T00:30:00Z')
    prisma.plannerTask.groupBy.mockResolvedValue([
      { userId: 'u1', _count: { _all: 3 } },
    ])

    await expect(service.sendPlanner(now)).resolves.toBe(1)

    expect(prisma.plannerTask.groupBy).toHaveBeenCalledWith({
      by: ['userId'],
      where: {
        date: new Date('2026-12-05T00:00:00Z'),
        status: { not: 'DONE' },
      },
      _count: { _all: true },
    })
    expect(notifications.notify).toHaveBeenCalledWith(['u1'], {
      kind: 'PLANNER_REMINDER',
      title: '3 việc hôm nay',
      body: 'Xem kế hoạch hôm nay trong Planner.',
      href: '/planner',
      dedupeKey: 'reminder:planner:2026-12-05',
    })
  })
})
