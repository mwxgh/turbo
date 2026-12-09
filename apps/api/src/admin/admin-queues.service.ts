import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { ModuleRef } from '@nestjs/core'

import { QUEUES } from '@repo/agenda/jobs'
import { type Job, type Queue, getQueueToken } from '@repo/infra/queue'

export const JOB_STATES = {
  waiting: 'waiting',
  active: 'active',
  delayed: 'delayed',
  failed: 'failed',
  completed: 'completed',
} as const
export type JobState = keyof typeof JOB_STATES

/** A job as the admin sees it. */
export interface QueueJobView {
  id: string
  name: string
  data: unknown
  attemptsMade: number
  failedReason: string | null
  createdAt: string
  processedAt: string | null
  finishedAt: string | null
}

const iso = (ms: number | undefined) => (ms ? new Date(ms).toISOString() : null)

const toView = (job: Job): QueueJobView => ({
  id: job.id ?? '',
  name: job.name,
  data: job.data as unknown,
  attemptsMade: job.attemptsMade,
  failedReason: job.failedReason || null,
  createdAt: new Date(job.timestamp).toISOString(),
  processedAt: iso(job.processedOn),
  finishedAt: iso(job.finishedOn),
})

/** BullMQ queues for the admin (ADR 0041): counts, jobs by state, retry / remove. */
@Injectable()
export class AdminQueuesService {
  constructor(private readonly moduleRef: ModuleRef) {}

  private queue(name: string): Queue {
    if (!(Object.values(QUEUES) as string[]).includes(name))
      throw new NotFoundException(`Unknown queue "${name}"`)
    return this.moduleRef.get<Queue>(getQueueToken(name), {
      strict: false,
    })
  }

  async summary() {
    return Promise.all(
      Object.values(QUEUES).map(async (name) => {
        const queue = this.queue(name)
        const [counts, paused] = await Promise.all([
          queue.getJobCounts(...Object.values(JOB_STATES)),
          queue.isPaused(),
        ])
        return {
          name,
          paused,
          counts: counts as Record<JobState, number>,
        }
      }),
    )
  }

  /** The latest jobs of one state, newest first. */
  async jobs(name: string, state: JobState, limit = 50) {
    const jobs = await this.queue(name).getJobs([state], 0, limit - 1, false)
    return jobs.filter(Boolean).map(toView)
  }

  private async job(name: string, id: string) {
    const job = await this.queue(name).getJob(id)
    if (!job) throw new NotFoundException('Job not found')
    return job
  }

  async retry(name: string, id: string) {
    const job = await this.job(name, id)
    if (!(await job.isFailed()))
      throw new BadRequestException('Only a failed job can be retried')
    await job.retry()
  }

  /** A job a worker is running holds a lock BullMQ refuses to remove: 409, not a 500. */
  async remove(name: string, id: string) {
    const job = await this.job(name, id)
    if (await job.isActive())
      throw new ConflictException('The job is running; wait until it ends')
    try {
      await job.remove()
    } catch (error) {
      // Picked up between the check and the remove
      if (await job.isActive().catch(() => false))
        throw new ConflictException('The job is running; wait until it ends')
      throw error
    }
  }
}
