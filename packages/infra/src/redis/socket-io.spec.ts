import type { Redis } from 'ioredis'
import { describe, expect, it, vi } from 'vitest'

import { createSocketEmitter } from './socket-io.js'

describe('createSocketEmitter', () => {
  it("publishes a room emit on the adapter's channel", () => {
    const publish = vi.fn()
    const emitter = createSocketEmitter<{ ping: (n: number) => void }>(
      { publish } as unknown as Redis,
      'dev:socket.io',
    )
    emitter.of('/events').to('user:u1').emit('ping', 1)
    expect(publish).toHaveBeenCalledWith(
      'dev:socket.io#/events#user:u1#',
      expect.any(Buffer),
    )
  })
})
