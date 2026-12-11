import { Test } from '@nestjs/testing'
import { ThrottlerGuard } from '@nestjs/throttler'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { NotificationsService } from '@repo/agenda/notifications'
import type { AuthUser } from '@repo/nest-common/auth/nest'

import { NotificationsController } from './notifications.controller'

describe('NotificationsController', () => {
  let controller: NotificationsController
  const service = {
    list: vi.fn(),
    unreadCount: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
    broadcast: vi.fn(() => Promise.resolve({ queued: true })),
  }
  const user = { id: '11111111-1111-4111-8111-111111111111' } as AuthUser
  const id = '22222222-2222-4222-8222-222222222222'

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: service }],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile()
    controller = moduleRef.get(NotificationsController)
  })

  it('scopes the bell to the signed-in user', async () => {
    const query = { page: 1, pageSize: 20 }
    await controller.list(user, query)
    await controller.unreadCount(user)
    await controller.read(user, id)
    await controller.readAll(user)
    expect(service.list).toHaveBeenCalledWith(user.id, query)
    expect(service.unreadCount).toHaveBeenCalledWith(user.id)
    expect(service.markRead).toHaveBeenCalledWith(user.id, id)
    expect(service.markAllRead).toHaveBeenCalledWith(user.id)
  })

  it('queues an announcement to everyone for the worker', async () => {
    await expect(
      controller.announce({ title: 'Hi', href: '/lingo' }),
    ).resolves.toEqual({ queued: true })
    expect(service.broadcast).toHaveBeenCalledWith({
      title: 'Hi',
      href: '/lingo',
      kind: 'ANNOUNCEMENT',
      dedupeKey: expect.stringMatching(
        /^announcement:[0-9a-f-]{36}$/,
      ) as string,
    })
  })
})
