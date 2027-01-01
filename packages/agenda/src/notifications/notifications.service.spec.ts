import { Logger, NotFoundException } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import type { JobsService } from '../jobs/jobs.service.js'
import {
  NotificationsService,
  SOCKET_EMITTER,
} from './notifications.service.js'

const at = new Date('2026-12-04T03:00:00Z')
const row = (userId: string) => ({
  id: `n-${userId}`,
  userId,
  kind: 'ANNOUNCEMENT',
  title: 'Hi',
  body: '',
  href: null,
  dedupeKey: null,
  readAt: null,
  createdAt: at,
})

describe('NotificationsService', () => {
  let service: NotificationsService
  const prisma = {
    user: { findMany: vi.fn() },
    notification: {
      createManyAndReturn: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      updateMany: vi.fn(),
    },
  }
  const emit = vi.fn()
  const to = vi.fn(() => ({ emit }))
  const emitter = { of: vi.fn(() => ({ to })) }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SOCKET_EMITTER, useValue: emitter },
      ],
    }).compile()
    service = moduleRef.get(NotificationsService)
  })

  it('stores one row per user, skips used dedupe keys and pushes the new ones', async () => {
    prisma.notification.createManyAndReturn.mockResolvedValue([row('u1')])
    const created = await service.notify(['u1', 'u2'], {
      kind: 'ANNOUNCEMENT',
      title: 'Hi',
      dedupeKey: 'k',
    })
    expect(prisma.notification.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ userId: 'u1', dedupeKey: 'k', body: '' }),
        expect.objectContaining({ userId: 'u2', dedupeKey: 'k' }),
      ],
      skipDuplicates: true,
    })
    expect(created).toHaveLength(1)
    expect(emitter.of).toHaveBeenCalledWith('/events')
    expect(to).toHaveBeenCalledWith('user:u1')
    expect(emit).toHaveBeenCalledWith('notification:new', {
      id: 'n-u1',
      kind: 'ANNOUNCEMENT',
      title: 'Hi',
      body: '',
      href: null,
      readAt: null,
      createdAt: at.toISOString(),
    })
  })

  it('keeps the stored rows when the push fails', async () => {
    prisma.notification.createManyAndReturn.mockResolvedValue([row('u1')])
    emit.mockImplementationOnce(() => {
      throw new Error('redis down')
    })
    await expect(
      service.notify(['u1'], { kind: 'ANNOUNCEMENT', title: 'Hi' }),
    ).resolves.toHaveLength(1)
  })

  it('sends new content to every user once per piece of content', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }])
    prisma.notification.createManyAndReturn.mockResolvedValue([])
    await service.contentPublished('lingo-test:t1', {
      title: 'Đề mới',
      href: '/lingo/tests/t1',
    })
    expect(prisma.notification.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          userId: 'u1',
          kind: 'CONTENT_PUBLISHED',
          dedupeKey: 'published:lingo-test:t1',
        }),
        expect.objectContaining({ userId: 'u2' }),
      ],
      skipDuplicates: true,
    })
  })

  it('hands a broadcast to the worker when the app has a queue, storing nothing itself', async () => {
    const jobs = { add: vi.fn(() => Promise.resolve({ id: 'j1' })) }
    const queued = new NotificationsService(
      prisma as unknown as PrismaService,
      undefined,
      jobs as unknown as JobsService,
    )
    const input = { kind: 'ANNOUNCEMENT' as const, title: 'Bảo trì' }
    await expect(queued.broadcast(input)).resolves.toEqual({ queued: true })
    expect(jobs.add).toHaveBeenCalledWith(
      'notifications.broadcast',
      input,
      undefined,
    )
    expect(prisma.user.findMany).not.toHaveBeenCalled()
  })

  it('queues one job per published piece and never fails the publish', async () => {
    const jobs = { add: vi.fn(() => Promise.reject(new Error('redis down'))) }
    const queued = new NotificationsService(
      prisma as unknown as PrismaService,
      undefined,
      jobs as unknown as JobsService,
    )
    const error = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {})
    await expect(
      queued.contentPublished('lingo-test:t1', { title: 'Đề mới' }),
    ).resolves.toBeUndefined()
    expect(jobs.add).toHaveBeenCalledWith(
      'notifications.broadcast',
      expect.objectContaining({ dedupeKey: 'published:lingo-test:t1' }),
      { jobId: 'broadcast-published-lingo-test-t1' },
    )
    expect(error).toHaveBeenCalledWith(expect.stringContaining('redis down'))
    error.mockRestore()
  })

  it('broadcasts in place without a queue (scripts) and says how many it sent', async () => {
    prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }])
    prisma.notification.createManyAndReturn.mockResolvedValue([
      row('u1'),
      row('u2'),
    ])
    await expect(
      service.broadcast({ kind: 'ANNOUNCEMENT', title: 'Hi' }),
    ).resolves.toEqual({ queued: false, sent: 2 })
  })

  it('lists and counts only the user’s own notifications', async () => {
    prisma.notification.findMany.mockResolvedValue([])
    prisma.notification.count.mockResolvedValue(0)
    await service.list('u1', { page: 1, pageSize: 20 })
    expect(prisma.notification.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    )
    await service.unreadCount('u1')
    expect(prisma.notification.count).toHaveBeenLastCalledWith({
      where: { userId: 'u1', readAt: null },
    })
  })

  it("marks one read, and 404s on someone else's", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 0 })
    prisma.notification.count.mockResolvedValue(0)
    await expect(service.markRead('u1', 'n1')).rejects.toBeInstanceOf(
      NotFoundException,
    )
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'n1', userId: 'u1', readAt: null },
      data: { readAt: expect.any(Date) as Date },
    })
    // Already read: fine
    prisma.notification.count.mockResolvedValue(1)
    await expect(service.markRead('u1', 'n1')).resolves.toBeUndefined()
  })
})
