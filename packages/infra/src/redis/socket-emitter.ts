import { Emitter } from '@socket.io/redis-emitter'
import type { Redis } from 'ioredis'

/*
 * Own subpath, apart from `./socket-io`: the api has no socket server, so its production
 * install has no `@nestjs/platform-socket.io` that `RedisIoAdapter` needs. Keep Nest and
 * socket.io server imports out of this file.
 */

/**
 * Emits Socket.IO events from a process without a socket server (the api): they go through
 * Redis to the socket instances of `RedisIoAdapter`. Same `channel` as the adapter.
 *
 *   createSocketEmitter<ServerToClientEvents>(redis, `${env.redisKeyPrefix}socket.io`)
 *     .of(SOCKET_NAMESPACE).to(userRoom(id)).emit('notification:new', payload)
 */
export function createSocketEmitter<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Emitter's own EventsMap constraint, which the package does not export
  Events extends Record<string, any>,
>(redis: Redis, channel: string): Emitter<Events> {
  return new Emitter<Events>(redis, { key: channel })
}

export type { Emitter as SocketEmitter } from '@socket.io/redis-emitter'
