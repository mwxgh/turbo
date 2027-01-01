import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type AgendaItem, AgendaService } from '@repo/agenda'
import { NotificationsService } from '@repo/agenda/notifications'

import { JobRunner } from '../job-runner.service'
import { PlannerRemindersJob } from './planner-reminders.job'

const item = (patch: Partial<AgendaItem>): AgendaItem => ({
  app: 'lingo',
  key: 'lingo:review',
  title: '32 thẻ từ vựng cần ôn',
  short: '32 thẻ',
  href: '/lingo/review',
  done: false,
  ...patch,
})

describe('PlannerRemindersJob', () => {
  let service: PlannerRemindersJob
  const days: Record<string, AgendaItem[]> = {}
  const agenda = {
    users: vi.fn(() => Promise.resolve(Object.keys(days))),
    today: vi.fn((userId: string) =>
      userId === 'broken'
        ? Promise.reject(new Error('down'))
        : Promise.resolve(days[userId] ?? []),
    ),
  }
  const notifications = {
    notify: vi.fn((ids: string[]) =>
      Promise.resolve(ids.map((id) => ({ id }))),
    ),
  }
  // 19:00 on 2026-12-04 in Vietnam
  const now = new Date('2026-12-04T12:00:00Z')

  beforeEach(async () => {
    vi.clearAllMocks()
    for (const key of Object.keys(days)) delete days[key]
    const moduleRef = await Test.createTestingModule({
      providers: [
        PlannerRemindersJob,
        { provide: AgendaService, useValue: agenda },
        { provide: NotificationsService, useValue: notifications },
        { provide: JobRunner, useValue: {} },
      ],
    }).compile()
    service = moduleRef.get(PlannerRemindersJob)
  })

  it('sends one morning digest of what is open, keyed by the day', async () => {
    days.u1 = [
      item({ app: 'planner', short: '3 việc', title: '3 việc hôm nay' }),
      item({}),
      item({ app: 'studio', short: '1 bài học', done: true }),
    ]
    await expect(service.send('morning', now)).resolves.toBe(1)
    expect(notifications.notify).toHaveBeenCalledWith(['u1'], {
      kind: 'PLANNER_REMINDER',
      title: 'Hôm nay: 3 việc · 32 thẻ',
      body: '3 việc hôm nay, 32 thẻ từ vựng cần ôn',
      href: '/planner',
      dedupeKey: 'reminder:morning:2026-12-04',
    })
  })

  it('nudges in the evening only who has something open, straight to it when it is one thing', async () => {
    days.u1 = [item({})]
    days.u2 = [item({ done: true })]
    await expect(service.send('evening', now)).resolves.toBe(1)
    expect(notifications.notify).toHaveBeenCalledOnce()
    expect(notifications.notify).toHaveBeenCalledWith(
      ['u1'],
      expect.objectContaining({
        title: 'Còn dở hôm nay: 32 thẻ',
        href: '/lingo/review',
        dedupeKey: 'reminder:evening:2026-12-04',
      }),
    )
  })

  it('still reminds the others when one user fails, then reports the run as failed', async () => {
    days.u1 = [item({})]
    days.broken = []
    await expect(service.send('evening', now)).rejects.toThrow(
      '1 failed, 1 sent',
    )
    expect(notifications.notify).toHaveBeenCalledWith(['u1'], expect.anything())
  })
})
