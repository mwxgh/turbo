import { hostname } from 'node:os'

import {
  type BeforeApplicationShutdown,
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common'

import type { Redis } from 'ioredis'

import { escapeGlob } from './redis-cache.js'
import { InjectRedis } from './tokens.js'

const KEY = 'heartbeat:'
const HEARTBEAT_OPTIONS = Symbol('HEARTBEAT_OPTIONS')

/** One running process of an app, as it last reported itself. */
export interface Heartbeat {
  /** `api`, `socket`, `worker` */
  service: string
  /** `<host>:<pid>`: one per container / process */
  instance: string
  startedAt: string
  /** Last report; gone `ttlSeconds` after the process stops */
  at: string
}

export interface HeartbeatOptions {
  service: string
  /** Default 10 s; the key lives three times as long. */
  intervalMs?: number
}

/** Writes this process's heartbeat to Redis every few seconds; removed on a clean shutdown. */
@Injectable()
export class HeartbeatService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(HeartbeatService.name)
  private readonly instance = `${hostname()}:${process.pid}`
  private readonly startedAt = new Date().toISOString()
  private timer?: NodeJS.Timeout

  constructor(
    @InjectRedis() private readonly redis: Redis,
    @Inject(HEARTBEAT_OPTIONS) private readonly options: HeartbeatOptions,
  ) {}

  private get key() {
    return `${KEY}${this.options.service}:${this.instance}`
  }

  async beat() {
    const interval = this.options.intervalMs ?? 10_000
    const beat: Heartbeat = {
      service: this.options.service,
      instance: this.instance,
      startedAt: this.startedAt,
      at: new Date().toISOString(),
    }
    await this.redis
      .set(this.key, JSON.stringify(beat), 'PX', interval * 3)
      .catch((error: unknown) =>
        this.logger.warn(`Heartbeat failed: ${String(error)}`),
      )
  }

  onApplicationBootstrap() {
    void this.beat()
    this.timer = setInterval(
      () => void this.beat(),
      this.options.intervalMs ?? 10_000,
    )
    this.timer.unref()
  }

  /** Before every onApplicationShutdown: RedisModule quits the client there. */
  async beforeApplicationShutdown() {
    clearInterval(this.timer)
    await this.redis.del(this.key).catch(() => undefined)
  }
}

/**
 * Every app reports it is alive (ADR 0041): `HeartbeatModule.forRoot({ service: 'worker' })`
 * after `RedisModule.forRoot`. The admin reads them with `readHeartbeats(redis)`.
 */
@Module({})
export class HeartbeatModule {
  static forRoot(options: HeartbeatOptions): DynamicModule {
    return {
      module: HeartbeatModule,
      providers: [
        { provide: HEARTBEAT_OPTIONS, useValue: options },
        HeartbeatService,
      ],
    }
  }
}

/** The processes alive now (a heartbeat in the last few seconds), every app, oldest start first. */
export async function readHeartbeats(redis: Redis): Promise<Heartbeat[]> {
  // keyPrefix is not applied to SCAN patterns nor stripped from replies (RedisCache.delByPrefix)
  const keyPrefix = redis.options.keyPrefix ?? ''
  const keys: string[] = []
  const stream = redis.scanStream({
    match: `${escapeGlob(keyPrefix + KEY)}*`,
    count: 200,
  })
  for await (const found of stream as AsyncIterable<string[]>)
    keys.push(...found.map((key) => key.slice(keyPrefix.length)))
  if (!keys.length) return []
  const values = await redis.mget(...keys)
  return values
    .flatMap((value) => (value ? [JSON.parse(value) as Heartbeat] : []))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
}
