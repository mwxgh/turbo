import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common'
import { SchedulerRegistry } from '@nestjs/schedule'

import { SCHEDULE_KEYS, type ScheduledJobInfo } from '@repo/agenda/jobs'
import { InjectRedis, type Redis } from '@repo/infra/redis'

const EVERY_MS = 30_000

/** Publishes the cron jobs of this worker and their next run for the admin (ADR 0041). */
@Injectable()
export class ScheduleReporter
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(ScheduleReporter.name)
  private timer?: NodeJS.Timeout

  constructor(
    private readonly registry: SchedulerRegistry,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  jobs(): ScheduledJobInfo[] {
    return [...this.registry.getCronJobs()]
      .map(([name, job]) => ({
        name,
        cron: String(job.cronTime.source),
        timeZone: job.cronTime.timeZone ?? null,
        nextRunAt: job.isActive
          ? job.nextDate().toJSDate().toISOString()
          : null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  async publish() {
    await this.redis
      .set(SCHEDULE_KEYS.jobs, JSON.stringify(this.jobs()), 'PX', EVERY_MS * 3)
      .catch((error: unknown) =>
        this.logger.warn(`Publishing the schedule failed: ${String(error)}`),
      )
  }

  onApplicationBootstrap() {
    void this.publish()
    this.timer = setInterval(() => void this.publish(), EVERY_MS)
    this.timer.unref()
  }

  onApplicationShutdown() {
    clearInterval(this.timer)
  }
}
