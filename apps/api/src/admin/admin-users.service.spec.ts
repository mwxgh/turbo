import { BadRequestException } from '@nestjs/common'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import type { RevokedSessions } from '@repo/nest-common/auth'

import { AdminUsersService } from './admin-users.service'

describe('AdminUsersService', () => {
  const prisma = {
    user: { findMany: vi.fn(), count: vi.fn(), update: vi.fn() },
    session: { findMany: vi.fn(), updateMany: vi.fn() },
  }
  const revoked = { revoke: vi.fn() }
  let service: AdminUsersService
  const admin = 'admin-id'
  const target = 'user-id'

  beforeEach(() => {
    vi.clearAllMocks()
    service = new AdminUsersService(
      prisma as unknown as PrismaService,
      revoked as unknown as RevokedSessions,
    )
  })

  it('lists users without the password hash, with their active sessions', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: target, email: 'a@b.c', _count: { sessions: 2 } },
    ])
    prisma.user.count.mockResolvedValue(1)
    const page = await service.list({ page: 1, pageSize: 20 })
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ omit: { passwordHash: true } }),
    )
    expect(page.items).toEqual([
      { id: target, email: 'a@b.c', activeSessions: 2 },
    ])
    expect(page.total).toBe(1)
  })

  it('never changes or locks the admin’s own account', async () => {
    await expect(service.setRole(admin, admin, 'USER')).rejects.toThrow(
      BadRequestException,
    )
    await expect(service.disable(admin, admin)).rejects.toThrow(
      BadRequestException,
    )
    expect(prisma.user.update).not.toHaveBeenCalled()
  })

  it('locks an account and ends its sessions at once', async () => {
    prisma.session.findMany.mockResolvedValue([{ id: 's1' }, { id: 's2' }])
    await expect(service.disable(admin, target)).resolves.toEqual({
      revoked: 2,
    })
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: target },
      data: { disabledAt: expect.any(Date) },
    })
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['s1', 's2'] } },
      data: { revokedAt: expect.any(Date) },
    })
    expect(revoked.revoke).toHaveBeenCalledWith('s1', 's2')
  })

  it('does nothing to sessions when there are none', async () => {
    prisma.session.findMany.mockResolvedValue([])
    await expect(service.revokeSessions(target)).resolves.toEqual({
      revoked: 0,
    })
    expect(prisma.session.updateMany).not.toHaveBeenCalled()
    expect(revoked.revoke).not.toHaveBeenCalled()
  })

  it('unlocks an account', async () => {
    await service.enable(target)
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: target },
      data: { disabledAt: null },
    })
  })
})
