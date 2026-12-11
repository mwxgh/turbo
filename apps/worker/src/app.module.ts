import { Module } from '@nestjs/common'

import { NotificationsCoreModule } from '@repo/agenda/notifications'
import { PrismaModule } from '@repo/db/nest'
import { QueueModule } from '@repo/infra/queue'
import { HeartbeatModule, RedisModule } from '@repo/infra/redis'
import { createLoggerModule } from '@repo/nest-common/logger'

import { env } from './env'
import { HealthModule } from './health/health.module'
import { AppQueueModule } from './queue/queue.module'
import { AppScheduleModule } from './schedule/schedule.module'

/**
 * Background work (ADR 0040): the cron jobs (`schedule/`) and queue consumers (`queue/`) of every app. The only app with a
 * scheduler: a job runs once however many api instances there are. Business logic shared with
 * the api comes from `@repo/agenda`.
 */
@Module({
  imports: [
    createLoggerModule({
      service: 'worker',
      env: env.APP_ENV,
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
      quietPaths: ['/worker/health'],
    }),
    PrismaModule.forRoot({ url: env.DATABASE_URL }),
    RedisModule.forRoot({ url: env.REDIS_URL, keyPrefix: env.redisKeyPrefix }),
    // Global NotificationsService (ADR 0038); same channel as the socket app's RedisIoAdapter
    NotificationsCoreModule.forRoot({
      socketChannel: `${env.redisKeyPrefix}socket.io`,
    }),
    // The admin sees this process alive (ADR 0041)
    HeartbeatModule.forRoot({ service: 'worker' }),
    // BullMQ: the jobs the api adds (ADR 0040)
    QueueModule.forRoot({
      prefix: `${env.redisKeyPrefix}bull`,
      consumer: true,
    }),
    HealthModule,
    AppScheduleModule,
    AppQueueModule,
  ],
})
export class AppModule {}
