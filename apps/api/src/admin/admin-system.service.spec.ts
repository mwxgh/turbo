import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SCHEDULE_KEYS } from '@repo/agenda/jobs'
import type { PrismaService } from '@repo/db/nest'
import type { Redis } from '@repo/infra/redis'

import type { AdminQueuesService } from './admin-queues.service'
import { AdminSystemService } from './admin-system.service'

describe('AdminSystemService', () => {
  const redis = {
    get: vi.fn(),
    hgetall: vi.fn(),
    scan: vi.fn(),
    mget: vi.fn(),
    options: { keyPrefix: 'test:' },
  }
  let service: AdminSystemService

  beforeEach(() => {
    vi.clearAllMocks()
    service = new AdminSystemService(
      {} as PrismaService,
      redis as unknown as Redis,
      {} as AdminQueuesService,
    )
  })

  it('merges published cron jobs with their last runs', async () => {
    const lastRun = { at: '2026-12-08T00:30:00.000Z', ok: true, durationMs: 4 }
    redis.get.mockResolvedValue(
      JSON.stringify([
        {
          name: 'planner.reminders.morning',
          cron: '30 7 * * *',
          timeZone: 'Asia/Ho_Chi_Minh',
          nextRunAt: '2026-12-09T00:30:00.000Z',
        },
      ]),
    )
    redis.hgetall.mockResolvedValue({
      'planner.reminders.morning': JSON.stringify(lastRun),
      'old.job': JSON.stringify({ ...lastRun, ok: false }),
    })
    await expect(service.schedule()).resolves.toEqual([
      { name: 'old.job', lastRun: { ...lastRun, ok: false } },
      {
        name: 'planner.reminders.morning',
        cron: '30 7 * * *',
        timeZone: 'Asia/Ho_Chi_Minh',
        nextRunAt: '2026-12-09T00:30:00.000Z',
        lastRun,
      },
    ])
    expect(redis.get).toHaveBeenCalledWith(SCHEDULE_KEYS.jobs)
  })

  it('shows no schedule while no worker has published one', async () => {
    redis.get.mockResolvedValue(null)
    redis.hgetall.mockResolvedValue({})
    await expect(service.schedule()).resolves.toEqual([])
  })
})
