import { randomUUID } from 'node:crypto'

import { Injectable, Module } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  type Job,
  Processor,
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
        QueueModule.forRoot({ prefix }),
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
