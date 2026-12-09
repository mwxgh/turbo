import { Injectable, Logger } from '@nestjs/common'

import { type JobRunRecord, SCHEDULE_KEYS } from '@repo/agenda/jobs'
import { InjectRedis, type Redis } from '@repo/infra/redis'

export interface RunOptions {
  /**
   * How long the run lock of one firing is held. Longer than the job ever takes and shorter than
   * the interval between two firings. Default 10 minutes.
   */
  lockSeconds?: number
}

/**
 * What every scheduled job needs (ADR 0040): one run per firing however many worker instances
 * there are (a Redis lock keyed by the job and the minute it fired), its duration and outcome in
 * the log and in the admin (last run per job), and a failure that is logged but never crashes the
 * worker. Use it through `@ScheduledJob`.
 */
@Injectable()
export class JobRunner {
  private readonly logger = new Logger(JobRunner.name)

  constructor(@InjectRedis() private readonly redis: Redis) {}

  /**
   * Runs `job` (`name`: `<app>.<what>`, e.g. `planner.reminders.morning`) unless another instance
   * already runs this firing. `job` may return a short summary for the log ("12 sent").
   * Resolves whether it ran.
   */
  async run(
    name: string,
    job: () => Promise<string | void>,
    { lockSeconds = 600 }: RunOptions = {},
  ): Promise<boolean> {
    const firing = new Date()
    firing.setSeconds(0, 0)
    const started = Date.now()
    try {
      const locked = await this.redis.set(
        `schedule:lock:${name}:${firing.toISOString()}`,
        '1',
        'EX',
        lockSeconds,
        'NX',
      )
      if (locked !== 'OK') {
        this.logger.debug(`${name}: already run by another instance`)
        return false
      }
    } catch (error) {
      // Recorded too: otherwise the admin keeps showing the previous run as fine
      this.logger.error(`${name}: no run lock (${String(error)})`)
      await this.record(name, {
        ok: false,
        durationMs: 0,
        error: `Not run: no run lock (${String(error)})`.slice(0, 500),
      })
      return false
    }
    try {
      const summary = await job()
      this.logger.log(
        `${name} done in ${Date.now() - started} ms${summary ? `: ${summary}` : ''}`,
      )
      await this.record(name, {
        ok: true,
        durationMs: Date.now() - started,
        ...(summary && { summary }),
      })
      return true
    } catch (error) {
      this.logger.error(
        `${name} failed after ${Date.now() - started} ms: ${String(error)}`,
        error instanceof Error ? error.stack : undefined,
      )
      await this.record(name, {
        ok: false,
        durationMs: Date.now() - started,
        error: String(error).slice(0, 500),
      })
      return false
    }
  }

  /** Last run per job, for the admin; a failure to record is only logged. */
  private async record(name: string, run: Omit<JobRunRecord, 'at'>) {
    const record: JobRunRecord = { at: new Date().toISOString(), ...run }
    await this.redis
      .hset(SCHEDULE_KEYS.lastRuns, name, JSON.stringify(record))
      .catch((error: unknown) =>
        this.logger.warn(`${name}: run not recorded (${String(error)})`),
      )
  }
}
