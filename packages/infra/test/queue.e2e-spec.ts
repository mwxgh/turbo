import { randomUUID } from 'node:crypto'

import { Injectable, Module } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import type { Redis } from 'ioredis'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  type Job,
  Processor,
  QUEUE_CONNECTION,
  type Queue,
  QueueModule,
  WorkerHost,
  getQueueToken,
} from '../src/queue/index.js'
import { RedisModule } from '../src/redis/index.js'

const QUEUE = 'e2e-queue'

/** Resolves the next processed job's result. */
@Injectable()
@Processor(QUEUE)
class EchoProcessor extends WorkerHost {
  readonly done: Promise<string>
  private resolve!: (value: string) => void

  constructor() {
    super()
    this.done = new Promise((resolve) => (this.resolve = resolve))
  }

  process(job: Job<{ text: string }>) {
    const result = job.data.text.toUpperCase()
    this.resolve(result)
    return Promise.resolve(result)
  }
}

@Module({
  imports: [QueueModule.register(QUEUE)],
  providers: [EchoProcessor],
})
class EchoModule {}

describe('@repo/infra/queue against a real Redis', () => {
  // A unique BullMQ prefix per run: tests never see other queues
  const prefix = `e2e:${randomUUID()}:bull`
  let queue: Queue
  let processor: EchoProcessor
  let close: () => Promise<void>

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        // The app's keyPrefix must not reach BullMQ (it refuses one)
        RedisModule.forRoot({ url: process.env.REDIS_URL!, keyPrefix: 'e2e:' }),
        QueueModule.forRoot({ prefix, consumer: true }),
        EchoModule,
      ],
    }).compile()
    await moduleRef.init()
    queue = moduleRef.get(getQueueToken(QUEUE))
    processor = moduleRef.get(EchoProcessor)
    close = async () => {
      await queue.obliterate({ force: true })
      await moduleRef.close()
    }
  })

  afterAll(async () => {
    await close()
  })

  it('hands a job from the producer to the processor, under the env prefix', async () => {
    const job = await queue.add('echo', { text: 'xin chào' })
    await expect(processor.done).resolves.toBe('XIN CHÀO')
    expect(job.queueQualifiedName).toBe(`${prefix}:${QUEUE}`)
    expect(job.opts).toMatchObject({ attempts: 3 })
  })
})

describe('@repo/infra/queue producer while Redis is down', () => {
  it('fails a job add at once instead of waiting for Redis', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        RedisModule.forRoot({ url: process.env.REDIS_URL! }),
        QueueModule.forRoot({ prefix: `e2e:${randomUUID()}:bull` }),
        QueueModule.register(QUEUE),
      ],
    }).compile()
    await moduleRef.init()
    const queue = moduleRef.get<Queue>(getQueueToken(QUEUE))
    const connection = moduleRef.get<Redis>(QUEUE_CONNECTION)
    try {
      await queue.waitUntilReady()
      // Drop the link as a Redis restart does: ioredis reconnects, the add must not wait for it
      connection.disconnect(true)
      await expect(queue.add('echo', { text: 'x' })).rejects.toThrow()
    } finally {
      await queue.obliterate({ force: true }).catch(() => undefined)
      await moduleRef.close()
    }
  })
})
