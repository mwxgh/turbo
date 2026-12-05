import { Test } from '@nestjs/testing'
import { ThrottlerGuard } from '@nestjs/throttler'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthUser } from '@repo/nest-common/auth/nest'

import { HabitsController } from './habits.controller'
import { HabitsService } from './habits.service'

describe('HabitsController', () => {
  let controller: HabitsController
  const service = {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    check: vi.fn(),
    uncheck: vi.fn(),
  }
  const user = { id: '11111111-1111-4111-8111-111111111111' } as AuthUser
  const id = '22222222-2222-4222-8222-222222222222'

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      controllers: [HabitsController],
      providers: [{ provide: HabitsService, useValue: service }],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile()
    controller = moduleRef.get(HabitsController)
  })

  it('scopes every route to the signed-in user', async () => {
    await controller.list(user)
    await controller.create(user, { name: 'Read' })
    await controller.update(user, id, { why: null })
    await controller.remove(user, id)
    await controller.check(user, { id, date: '2026-12-05' })
    await controller.uncheck(user, { id, date: '2026-12-05' })

    expect(service.list).toHaveBeenCalledWith(user.id)
    expect(service.create).toHaveBeenCalledWith(user.id, { name: 'Read' })
    expect(service.update).toHaveBeenCalledWith(user.id, id, { why: null })
    expect(service.remove).toHaveBeenCalledWith(user.id, id)
    expect(service.check).toHaveBeenCalledWith(user.id, id, '2026-12-05')
    expect(service.uncheck).toHaveBeenCalledWith(user.id, id, '2026-12-05')
  })
})
