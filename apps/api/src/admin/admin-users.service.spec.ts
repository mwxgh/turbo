import { BadRequestException } from '@nestjs/common'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import type { SocketEmitter } from '@repo/infra/redis/socket-emitter'
import type { RevokedSessions } from '@repo/nest-common/auth'
import {
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  userRoom,
} from '@repo/socket-events'

import { AdminUsersService } from './admin-users.service'

describe('AdminUsersService', () => {
  const prisma = {
    user: {
      findMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    session: { findMany: vi.fn(), updateMany: vi.fn() },
    $queryRaw: vi.fn(),
    $transaction: vi.fn((run: (tx: unknown) => unknown) => run(prisma)),
  }
  const revoked = { revoke: vi.fn() }
  const disconnectSockets = vi.fn()
  const inRoom = vi.fn(() => ({ disconnectSockets }))
  const of = vi.fn(() => ({ in: inRoom }))
  const sockets = { of }
  let service: AdminUsersService
  const admin = 'admin-id'
  const target = 'user-id'

  beforeEach(() => {
    vi.clearAllMocks()
    prisma.$queryRaw.mockResolvedValue([{ id: admin }, { id: target }])
    service = new AdminUsersService(
      prisma as unknown as PrismaService,
      revoked as unknown as RevokedSessions,
      sockets as unknown as SocketEmitter<ServerToClientEvents>,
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

  it('never demotes or locks the last active admin', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: target }])
    await expect(service.setRole(admin, target, 'USER')).rejects.toThrow(
      'at least one admin',
    )
    await expect(service.disable(admin, target)).rejects.toThrow(
      'at least one admin',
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
    expect(of).toHaveBeenCalledWith(SOCKET_NAMESPACE)
    expect(inRoom).toHaveBeenCalledWith(userRoom(target))
    expect(disconnectSockets).toHaveBeenCalledWith(true)
  })

  it('ends the sessions of a demoted admin at once (the token carries the role)', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({ role: 'ADMIN' })
    prisma.session.findMany.mockResolvedValue([{ id: 's1' }])
    await service.setRole(admin, target, 'USER')
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: target },
      data: { role: 'USER' },
    })
    expect(revoked.revoke).toHaveBeenCalledWith('s1')
    expect(disconnectSockets).toHaveBeenCalledWith(true)
  })

  it('keeps the sessions of a promoted user', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({ role: 'USER' })
    await service.setRole(admin, target, 'ADMIN')
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: target },
      data: { role: 'ADMIN' },
    })
    expect(prisma.session.findMany).not.toHaveBeenCalled()
    expect(disconnectSockets).not.toHaveBeenCalled()
  })

  it('still revokes when the socket channel fails', async () => {
    prisma.session.findMany.mockResolvedValue([{ id: 's1' }])
    disconnectSockets.mockImplementationOnce(() => {
      throw new Error('redis down')
    })
    await expect(service.revokeSessions(target)).resolves.toEqual({
      revoked: 1,
    })
    expect(revoked.revoke).toHaveBeenCalledWith('s1')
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
