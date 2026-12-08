import { Logger } from '@nestjs/common'

import type { JobName, JobPayloads } from '@repo/agenda/jobs'
import { type Job, UnrecoverableError, WorkerHost } from '@repo/infra/queue'

/** One handler per job name of the queue; may return a short summary for the log ("12 sent"). */
export type JobHandlers<N extends JobName> = {
  [K in N]: (
    data: JobPayloads[K],
    job: Job<JobPayloads[K]>,
  ) => Promise<string | void>
}

/**
 * What every queue processor needs (ADR 0040): the job routed to its typed handler by name,
 * duration and attempt in the log, a retry left to BullMQ (the error is rethrown; the last
 * attempt is logged as an error). A job name without a handler fails at once, never retried.
 *
 *   @Processor(QUEUES.lingo)
 *   export class LingoProcessor extends JobProcessor<'lingo.generate'> {
 *     protected get handlers() { return { 'lingo.generate': (data) => … } }
 *   }
 */
export abstract class JobProcessor<N extends JobName> extends WorkerHost {
  protected readonly logger = new Logger(this.constructor.name)

  protected abstract get handlers(): JobHandlers<N>

  async process(job: Job): Promise<string | void> {
    const handler = this.handlers[job.name as N] as
      ((data: unknown, job: Job) => Promise<string | void>) | undefined
    if (!handler)
      throw new UnrecoverableError(`No handler for job "${job.name}"`)
    const label = `${job.name} #${job.id} (attempt ${job.attemptsMade + 1}/${job.opts.attempts ?? 1})`
    const started = Date.now()
    try {
      const summary = await handler(job.data, job)
      this.logger.log(
        `${label} done in ${Date.now() - started} ms${summary ? `: ${summary}` : ''}`,
      )
      return summary
    } catch (error) {
      const last = job.attemptsMade + 1 >= (job.opts.attempts ?? 1)
      const message = `${label} failed after ${Date.now() - started} ms: ${String(error)}`
      if (last)
        this.logger.error(
          message,
          error instanceof Error ? error.stack : undefined,
        )
      else this.logger.warn(`${message}; retrying`)
      throw error
    }
  }
}
