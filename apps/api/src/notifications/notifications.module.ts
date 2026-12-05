import { Module } from '@nestjs/common'

import { REDIS, type Redis } from '@repo/infra/redis'
import { createSocketEmitter } from '@repo/infra/redis/socket-emitter'
import type { ServerToClientEvents } from '@repo/socket-events'

import { env } from '../env'
import { NotificationsController } from './notifications.controller'
import { NotificationsService, SOCKET_EMITTER } from './notifications.service'
import { RemindersService } from './reminders.service'

/** Notifications: stored per user, pushed over the socket app's Redis channel (ADR 0038). */
@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    RemindersService,
    {
      provide: SOCKET_EMITTER,
      inject: [REDIS],
      // Same channel as the socket app's RedisIoAdapter (apps/socket/src/app.setup.ts)
      useFactory: (redis: Redis) =>
        createSocketEmitter<ServerToClientEvents>(
          redis,
          `${env.redisKeyPrefix}socket.io`,
        ),
    },
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
