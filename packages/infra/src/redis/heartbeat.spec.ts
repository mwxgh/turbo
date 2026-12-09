import { hostname } from 'node:os'

import type { Redis } from 'ioredis'
import { describe, expect, it, vi } from 'vitest'

import { HeartbeatService } from './heartbeat.js'

describe('HeartbeatService', () => {
  it('removes its key before the app shuts down, while Redis is still open', async () => {
    const del = vi.fn().mockResolvedValue(1)
    const service = new HeartbeatService({ del } as unknown as Redis, {
      service: 'worker',
    })
    // Not onApplicationShutdown: RedisModule quits the client there
    expect('onApplicationShutdown' in service).toBe(false)
    await service.beforeApplicationShutdown()
    expect(del).toHaveBeenCalledWith(
      `heartbeat:worker:${hostname()}:${process.pid}`,
    )
  })

  it('never fails the shutdown when the key cannot be removed', async () => {
    const del = vi.fn().mockRejectedValue(new Error('closed'))
    const service = new HeartbeatService({ del } as unknown as Redis, {
      service: 'api',
    })
    await expect(service.beforeApplicationShutdown()).resolves.toBeUndefined()
  })
})
