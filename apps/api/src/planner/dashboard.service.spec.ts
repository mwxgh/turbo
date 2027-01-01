import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AgendaService } from '@repo/agenda'
import { PrismaService } from '@repo/db/nest'

import { PlannerDashboardService } from './dashboard.service'

const userId = '11111111-1111-4111-8111-111111111111'
// 10:00 on Saturday 2026-12-05 in Vietnam
const now = new Date('2026-12-05T03:00:00Z')
const day = (key: string) => new Date(`${key}T00:00:00Z`)
const task = (id: string, date: string, status = 'TODO') => ({
  id,
  date: day(date),
  status,
})

describe('PlannerDashboardService', () => {
  let service: PlannerDashboardService
  const prisma = {
    plannerTask: { findMany: vi.fn() },
    plannerHabit: { findMany: vi.fn() },
    plannerJournalEntry: { findMany: vi.fn(), findFirst: vi.fn() },
  }

  const agendaItems = [{ key: 'lingo:review' }]
  const agenda = { today: vi.fn(() => Promise.resolve(agendaItems)) }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlannerDashboardService,
        { provide: PrismaService, useValue: prisma },
        { provide: AgendaService, useValue: agenda },
      ],
    }).compile()
    service = moduleRef.get(PlannerDashboardService)
  })

  it('sums up today, this week, habits and the streak', async () => {
    prisma.plannerTask.findMany
      // this week (Mon 30/11 – Sun 06/12)
      .mockResolvedValueOnce([
        task('a', '2026-12-05', 'DONE'),
        task('b', '2026-12-05'),
        task('c', '2026-12-01', 'DONE'),
      ])
      // overdue
      .mockResolvedValueOnce([
        task('o1', '2026-11-20'),
        task('o2', '2026-12-04'),
      ])
      // coming up
      .mockResolvedValueOnce([task('d', '2026-12-07')])
      // done tasks: Thu 3rd (Vietnam) and today
      .mockResolvedValueOnce([
        { completedAt: new Date('2026-12-03T05:00:00Z') },
        { completedAt: new Date('2026-12-05T02:00:00Z') },
      ])
    prisma.plannerHabit.findMany.mockResolvedValue([
      {
        id: 'h1',
        name: 'Read',
        color: 'sky',
        checks: [{ date: day('2026-12-04') }],
      },
      {
        id: 'h2',
        name: 'Walk',
        color: 'rose',
        checks: [{ date: day('2026-12-05') }],
      },
    ])
    prisma.plannerJournalEntry.findMany.mockResolvedValue([
      { date: day('2026-12-02'), mood: 'TOUGH' },
      { date: day('2026-12-02'), mood: 'GREAT' },
    ])
    const checkin = {
      id: 'j',
      date: day('2026-12-05'),
      mood: 'OKAY',
      body: 'Hi',
    }
    prisma.plannerJournalEntry.findFirst.mockResolvedValue(checkin)

    const dash = await service.dashboard(userId, now)

    expect(dash.today).toBe('2026-12-05')
    expect(dash.stats).toEqual({
      tasksToday: { done: 1, total: 2 },
      overdue: 2,
      habitsToday: { done: 1, total: 2 },
      // 2nd (journal), 3rd (task), 4th (habit), 5th (task, habit)
      streak: { current: 4, best: 4 },
    })
    expect(dash.tasks.map((t) => t.id)).toEqual(['a', 'b'])
    expect(dash.week.map((d) => d.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
    expect(dash.week[1]).toEqual({
      date: '2026-12-01',
      total: 1,
      done: 1,
      active: false,
      mood: null,
    })
    // The last mood written about the day wins
    expect(dash.week[2]).toMatchObject({ active: true, mood: 'GREAT' })
    expect(dash.habits).toEqual([
      { id: 'h1', name: 'Read', color: 'sky', doneToday: false, streak: 1 },
      { id: 'h2', name: 'Walk', color: 'rose', doneToday: true, streak: 1 },
    ])
    expect(dash.activity.at(-1)).toEqual({ date: '2026-12-05', count: 1 })
    expect(dash.agenda).toBe(agendaItems)
    expect(agenda.today).toHaveBeenCalledWith(userId, now)
    expect(dash.checkin).toBe(checkin)
    expect(dash.overdue.map((t) => t.id)).toEqual(['o1', 'o2'])
    expect(prisma.plannerTask.findMany).toHaveBeenNthCalledWith(2, {
      where: {
        userId,
        status: { not: 'DONE' },
        date: { lt: day('2026-12-05') },
      },
      orderBy: [{ date: 'asc' }, { position: 'asc' }],
    })
  })
})
