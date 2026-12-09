import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common'
import type { ModuleRef } from '@nestjs/core'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { QUEUES } from '@repo/agenda/jobs'

import { AdminQueuesService } from './admin-queues.service'

describe('AdminQueuesService', () => {
  const job = {
    id: '7',
    name: 'notifications.broadcast',
    data: { title: 'Hi' },
    attemptsMade: 3,
    failedReason: 'boom',
    timestamp: Date.UTC(2026, 11, 8),
    processedOn: Date.UTC(2026, 11, 8, 0, 0, 1),
    finishedOn: undefined,
    isFailed: vi.fn(),
    isActive: vi.fn(),
    retry: vi.fn(),
    remove: vi.fn(),
  }
  const queue = {
    getJobCounts: vi.fn(),
    isPaused: vi.fn(),
    getJobs: vi.fn(),
    getJob: vi.fn(),
  }
  const moduleRef = { get: vi.fn(() => queue) }
  let service: AdminQueuesService

  beforeEach(() => {
    vi.clearAllMocks()
    queue.getJob.mockResolvedValue(job)
    job.isActive.mockResolvedValue(false)
    service = new AdminQueuesService(moduleRef as unknown as ModuleRef)
  })

  it('summarises every declared queue', async () => {
    queue.getJobCounts.mockResolvedValue({ waiting: 1, failed: 2 })
    queue.isPaused.mockResolvedValue(false)
    await expect(service.summary()).resolves.toEqual(
      Object.values(QUEUES).map((name) => ({
        name,
        paused: false,
        counts: { waiting: 1, failed: 2 },
      })),
    )
  })

  it('lists jobs of a state as plain views', async () => {
    queue.getJobs.mockResolvedValue([job, undefined])
    const [view] = await service.jobs(QUEUES.notifications, 'failed')
    expect(queue.getJobs).toHaveBeenCalledWith(['failed'], 0, 49, false)
    expect(view).toEqual({
      id: '7',
      name: 'notifications.broadcast',
      data: { title: 'Hi' },
      attemptsMade: 3,
      failedReason: 'boom',
      createdAt: '2026-12-08T00:00:00.000Z',
      processedAt: '2026-12-08T00:00:01.000Z',
      finishedAt: null,
    })
  })

  it('rejects an unknown queue or job', async () => {
    await expect(service.jobs('nope', 'failed')).rejects.toThrow(
      NotFoundException,
    )
    queue.getJob.mockResolvedValue(undefined)
    await expect(service.remove(QUEUES.notifications, '1')).rejects.toThrow(
      NotFoundException,
    )
  })

  it('retries only a failed job', async () => {
    job.isFailed.mockResolvedValue(false)
    await expect(service.retry(QUEUES.notifications, '7')).rejects.toThrow(
      BadRequestException,
    )
    job.isFailed.mockResolvedValue(true)
    await service.retry(QUEUES.notifications, '7')
    expect(job.retry).toHaveBeenCalledOnce()
  })

  it('removes a job', async () => {
    await service.remove(QUEUES.notifications, '7')
    expect(job.remove).toHaveBeenCalledOnce()
  })

  it('refuses to remove a running job with 409', async () => {
    job.isActive.mockResolvedValue(true)
    await expect(service.remove(QUEUES.notifications, '7')).rejects.toThrow(
      ConflictException,
    )
    expect(job.remove).not.toHaveBeenCalled()
  })

  it('answers 409 when a worker picks the job up during the remove', async () => {
    job.isActive.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    job.remove.mockRejectedValueOnce(new Error('Job 7 could not be removed'))
    await expect(service.remove(QUEUES.notifications, '7')).rejects.toThrow(
      ConflictException,
    )
  })

  it('rethrows other remove errors', async () => {
    job.remove.mockRejectedValueOnce(new Error('boom'))
    await expect(service.remove(QUEUES.notifications, '7')).rejects.toThrow(
      'boom',
    )
  })
})
