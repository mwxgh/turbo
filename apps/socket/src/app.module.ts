import { Module } from '@nestjs/common'

import { HeartbeatModule, REDIS, RedisModule } from '@repo/infra/redis'
import { AuthModule } from '@repo/nest-common/auth/nest'
import { createLoggerModule } from '@repo/nest-common/logger'

import { ChatModule } from './chat/chat.module'
import { env } from './env'
import { HealthModule } from './health/health.module'
import { NotificationsModule } from './notifications/notifications.module'

@Module({
  imports: [
    createLoggerModule({
      service: 'socket',
      env: env.APP_ENV,
      level: env.LOG_LEVEL,
      format: env.LOG_FORMAT,
      quietPaths: ['/socket/health'],
    }),
    RedisModule.forRoot({ url: env.REDIS_URL, keyPrefix: env.redisKeyPrefix }),
    // The admin sees this process alive (ADR 0041)
    HeartbeatModule.forRoot({ service: 'socket' }),
    // HTTP routes need a token unless @Public(); socket connections: see ChatGateway.afterInit
    AuthModule.forRoot({
      secret: env.JWT_SECRET,
      accessCookie: env.authCookies.access,
      revocationStore: REDIS,
    }),
    HealthModule,
    ChatModule,
    NotificationsModule,
  ],
})
export class AppModule {}
