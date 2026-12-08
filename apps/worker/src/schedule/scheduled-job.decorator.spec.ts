import { Injectable } from '@nestjs/common'
import { ScheduleModule, SchedulerRegistry } from '@nestjs/schedule'
import { Test } from '@nestjs/testing'

import { describe, expect, it, vi } from 'vitest'

import { JobRunner } from './job-runner.service'
import { ScheduledJob } from './scheduled-job.decorator'

@Injectable()
class SampleJob {
  constructor(readonly runner: JobRunner) {}

  @ScheduledJob('sample.nightly', '0 3 * * *')
  nightly() {
    return Promise.resolve('3 cleaned')
  }
}

describe('@ScheduledJob', () => {
  it('runs the method through the JobRunner under its name', async () => {
    const run = vi.fn((_name: string, job: () => Promise<string | void>) =>
      job().then(() => true),
    )
    const sample = new SampleJob({ run } as unknown as JobRunner)
    await sample.nightly()
    expect(run).toHaveBeenCalledWith('sample.nightly', expect.any(Function))
    await expect(run.mock.calls[0]![1]()).resolves.toBe('3 cleaned')
  })

  it('registers a named cron job in Vietnam time with Nest', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [SampleJob, { provide: JobRunner, useValue: {} }],
    }).compile()
    await moduleRef.init()
    const job = moduleRef.get(SchedulerRegistry).getCronJob('sample.nightly')
    expect(String(job.cronTime.source)).toBe('0 3 * * *')
    expect(job.cronTime.timeZone).toBe('Asia/Ho_Chi_Minh')
    await moduleRef.close()
  })
})
