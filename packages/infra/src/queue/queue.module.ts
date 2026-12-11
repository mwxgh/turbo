import { BullModule } from '@nestjs/bullmq'
import {
  type DynamicModule,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common'

import type { Redis } from 'ioredis'

import { REDIS } from '../redis/tokens.js'
import { InjectQueueConnection, QUEUE_CONNECTION } from './tokens.js'

export interface QueueModuleOptions {
  /**
   * Key prefix of every queue, per environment: `${env.redisKeyPrefix}bull` (`prod:bull`). BullMQ
   * keeps its own prefix: it refuses a connection with an ioredis `keyPrefix`.
   */
  prefix: string
  /**
   * The app runs `@Processor`s (the worker): their blocking commands need `maxRetriesPerRequest:
   * null`, so commands wait while Redis is down. Producers (api) leave it off: a command fails at
   * once instead, and a request that adds a job errors instead of hanging.
   */
  consumer?: boolean
}

/** Retried 3 times (5 s, 10 s, 20 s); kept a day when done, a week when failed (to look into). */
export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * 3600, count: 1_000 },
  removeOnFail: { age: 7 * 24 * 3600 },
} as const

/**
 * BullMQ for the Nest apps (ADR 0040), on the app's Redis (`RedisModule.forRoot` first):
 *
 *   QueueModule.forRoot({ prefix: `${env.redisKeyPrefix}bull` })   // once per app
 *   QueueModule.register('notifications')                         // the queues a module uses
 *
 * The connection is a `duplicate()` of `REDIS` without its keyPrefix, closed on shutdown. An app
 * with `@Processor`s passes `consumer: true` (else BullMQ refuses the worker's connection).
 * Producers: `@InjectQueue(name) queue: Queue`; consumers: `@Processor(name)` + `WorkerHost`.
 */
@Module({})
export class QueueModule implements OnApplicationShutdown {
  constructor(@InjectQueueConnection() private readonly connection: Redis) {}

  static forRoot({ prefix, consumer }: QueueModuleOptions): DynamicModule {
    return {
      module: QueueModule,
      global: true,
      imports: [
        BullModule.forRootAsync({
          inject: [QUEUE_CONNECTION],
          useFactory: (connection: Redis) => ({
            connection,
            prefix,
            defaultJobOptions: DEFAULT_JOB_OPTIONS,
          }),
        }),
      ],
      providers: [
        {
          provide: QUEUE_CONNECTION,
          inject: [REDIS],
          useFactory: (redis: Redis) =>
            redis.duplicate({
              keyPrefix: '',
              ...(consumer
                ? { maxRetriesPerRequest: null }
                : { enableOfflineQueue: false }),
            }),
        },
      ],
      exports: [QUEUE_CONNECTION, BullModule],
    }
  }

  /** Registers queues by name in the importing module (producer or consumer side). */
  static register(...names: string[]): DynamicModule {
    return BullModule.registerQueue(...names.map((name) => ({ name })))
  }

  async onApplicationShutdown() {
    if (this.connection.status === 'ready') await this.connection.quit()
    else this.connection.disconnect()
  }
}
