import { type DynamicModule, Injectable, Module } from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'

import {
  type JobsOptions,
  type Queue,
  QueueModule,
  getQueueToken,
} from '@repo/infra/queue'

import { JOB_QUEUES, type JobName, type JobPayloads, QUEUES } from './jobs.js'

/** Adds a typed job to its queue; the worker runs it (ADR 0040). */
@Injectable()
export class JobsService {
  constructor(private readonly moduleRef: ModuleRef) {}

  add<N extends JobName>(name: N, data: JobPayloads[N], opts?: JobsOptions) {
    const queue = this.moduleRef.get<Queue>(getQueueToken(JOB_QUEUES[name]), {
      strict: false,
    })
    return queue.add(name, data, opts)
  }
}

/**
 * Producer side, global: `JobsModule.forRoot()` after `QueueModule.forRoot(...)`. An app with it
 * hands broadcasts to the worker; without it (scripts) they run in place.
 */
@Module({})
export class JobsModule {
  static forRoot(): DynamicModule {
    return {
      module: JobsModule,
      global: true,
      imports: [QueueModule.register(...Object.values(QUEUES))],
      providers: [JobsService],
      exports: [JobsService],
    }
  }
}
