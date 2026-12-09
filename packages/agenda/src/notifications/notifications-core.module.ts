import { type DynamicModule, Module } from '@nestjs/common'

import { REDIS, type Redis } from '@repo/infra/redis'
import { createSocketEmitter } from '@repo/infra/redis/socket-emitter'
import type { ServerToClientEvents } from '@repo/socket-events'

import {
  NotificationsService,
  SOCKET_EMITTER,
} from './notifications.service.js'

export interface NotificationsCoreOptions {
  /** Redis channel of the socket app's adapter: `${env.redisKeyPrefix}socket.io` */
  socketChannel: string
}

/**
 * Global `NotificationsService` (ADR 0038): stores the row, pushes `notification:new` through the
 * socket app's Redis channel. Needs the global `PrismaService` and `REDIS`. Register once per app:
 * `NotificationsCoreModule.forRoot({ socketChannel })`.
 */
@Module({})
export class NotificationsCoreModule {
  static forRoot({ socketChannel }: NotificationsCoreOptions): DynamicModule {
    return {
      module: NotificationsCoreModule,
      global: true,
      providers: [
        NotificationsService,
        {
          provide: SOCKET_EMITTER,
          inject: [REDIS],
          useFactory: (redis: Redis) =>
            createSocketEmitter<ServerToClientEvents>(redis, socketChannel),
        },
      ],
      // SOCKET_EMITTER too: the admin closes a signed-out user's sockets through it
      exports: [NotificationsService, SOCKET_EMITTER],
    }
  }
}
