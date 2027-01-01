import { Module } from '@nestjs/common'
import { ThrottlerModule } from '@nestjs/throttler'

import { JobsModule } from '@repo/agenda/jobs'
import { NotificationsCoreModule } from '@repo/agenda/notifications'
import { PrismaModule } from '@repo/db/nest'
import { ElasticsearchModule } from '@repo/infra/elasticsearch'
import { QueueModule } from '@repo/infra/queue'
import {
  HeartbeatModule,
  REDIS,
  type Redis,
  RedisModule,
  RedisThrottlerStorage,
} from '@repo/infra/redis'
import { AuthModule as JwtAuthModule } from '@repo/nest-common/auth/nest'
import { createLoggerModule } from '@repo/nest-common/logger'

import { AdminModule } from './admin/admin.module'
import { AuthModule } from './auth/auth.module'
import { loginThrottler } from './auth/login-throttler'
import { env } from './env'
import { FilesModule } from './files/files.module'
import { HealthModule } from './health/health.module'
import { LingoModule } from './lingo/lingo.module'
import { NewsModule } from './news/news.module'
import { NotificationsModule } from './notifications/notifications.module'
import { OAuthModule } from './oauth/oauth.module'
import { PlannerModule } from './planner/planner.module'
import { StudioModule } from './studio/studio.module'

@Module({
  imports: [
    createLoggerModule({
      service: 'api',
      env: env.APP_ENV,
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
      quietPaths: ['/api/health'],
    }),
    PrismaModule.forRoot({ url: env.DATABASE_URL }),
    RedisModule.forRoot({ url: env.REDIS_URL, keyPrefix: env.redisKeyPrefix }),
    // The admin sees this process alive (ADR 0041)
    HeartbeatModule.forRoot({ service: 'api' }),
    // Optional: without it, Lingo card search runs in Postgres
    ...(env.ELASTICSEARCH_URL
      ? [
          ElasticsearchModule.forRoot({
            node: env.ELASTICSEARCH_URL,
            indexPrefix: env.elasticsearchIndexPrefix,
          }),
        ]
      : []),
    // Opt-in per controller: @UseGuards(ThrottlerGuard). Counters shared by all instances through Redis
    ThrottlerModule.forRootAsync({
      inject: [REDIS],
      useFactory: (redis: Redis) => ({
        throttlers: [
          { limit: env.RATE_LIMIT, ttl: env.RATE_LIMIT_TTL_SECONDS * 1000 },
          loginThrottler,
        ],
        storage: new RedisThrottlerStorage(redis),
      }),
    }),
    // Global guard: every route needs a signed-in user unless it is @Public()
    JwtAuthModule.forRoot({
      secret: env.JWT_SECRET,
      accessTtlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
      accessCookie: env.authCookies.access,
      revocationStore: REDIS,
    }),
    // Background jobs (BullMQ): the api adds them, the worker runs them (ADR 0040)
    QueueModule.forRoot({ prefix: `${env.redisKeyPrefix}bull` }),
    JobsModule.forRoot(),
    // Global NotificationsService (ADR 0038); same channel as the socket app's RedisIoAdapter
    NotificationsCoreModule.forRoot({
      socketChannel: `${env.redisKeyPrefix}socket.io`,
    }),
    AuthModule,
    OAuthModule,
    AdminModule,
    HealthModule,
    FilesModule,
    StudioModule,
    LingoModule,
    PlannerModule,
    NotificationsModule,
    NewsModule,
  ],
})
export class AppModule {}
