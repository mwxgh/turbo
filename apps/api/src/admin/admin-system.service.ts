import { Injectable, Logger } from '@nestjs/common'

import {
  type JobRunRecord,
  SCHEDULE_KEYS,
  type ScheduledJobInfo,
} from '@repo/agenda/jobs'
import { PrismaService } from '@repo/db/nest'
import {
  type Heartbeat,
  InjectRedis,
  type Redis,
  pingRedis,
  readHeartbeats,
} from '@repo/infra/redis'
import {
  ACTIVITY_DAYS,
  activitySince,
  dailyCounts,
  dayRange,
  probe,
} from '@repo/utils'

import { AdminQueuesService } from './admin-queues.service'

/** The processes the admin expects to see running (ADR 0041). */
export const SERVICES = ['api', 'socket', 'worker'] as const

export interface ScheduleRow extends Partial<ScheduledJobInfo> {
  name: string
  lastRun: JobRunRecord | null
}

const DAY_MS = 24 * 3600 * 1000

/** Overview, services, cron jobs: what the admin area shows besides accounts and queues. */
@Injectable()
export class AdminSystemService {
  private readonly logger = new Logger(AdminSystemService.name)

  constructor(
    private readonly prisma: PrismaService,
    @InjectRedis() private readonly redis: Redis,
    private readonly queues: AdminQueuesService,
  ) {}

  /** Every expected service with its live instances (none = down). */
  async services() {
    const beats = await readHeartbeats(this.redis)
    return SERVICES.map((service) => {
      const instances: Heartbeat[] = beats.filter((b) => b.service === service)
      return { service, up: instances.length > 0, instances }
    })
  }

  /** Cron jobs the worker publishes, plus any job with a recorded run (e.g. while it is down). */
  async schedule(): Promise<ScheduleRow[]> {
    const [published, runs] = await Promise.all([
      this.redis.get(SCHEDULE_KEYS.jobs),
      this.redis.hgetall(SCHEDULE_KEYS.lastRuns),
    ])
    const jobs = published ? (JSON.parse(published) as ScheduledJobInfo[]) : []
    const names = [
      ...new Set([...jobs.map((j) => j.name), ...Object.keys(runs)]),
    ]
    return names.sort().map((name) => ({
      ...jobs.find((job) => job.name === name),
      name,
      lastRun: runs[name] ? (JSON.parse(runs[name]) as JobRunRecord) : null,
    }))
  }

  /** This api's own dependencies. */
  async checks() {
    const [database, redis] = await Promise.all([
      probe(
        () => this.prisma.$queryRaw`SELECT 1`,
        2_000,
        (error) => this.logger.warn(`Database check failed: ${String(error)}`),
      ),
      pingRedis(this.redis, 2_000),
    ])
    return { database, redis }
  }

  async system() {
    const [services, schedule, checks] = await Promise.all([
      this.services(),
      this.schedule(),
      this.checks(),
    ])
    return { services, schedule, checks }
  }

  private async orEmpty<T>(part: string, load: () => Promise<T[]>) {
    try {
      return await load()
    } catch (error) {
      this.logger.warn(`Dashboard ${part} unavailable: ${String(error)}`)
      return [] as T[]
    }
  }

  /** GET /admin/dashboard: one aggregate for the overview (ADR 0037). */
  async dashboard(now = new Date()) {
    const { start } = dayRange(now)
    const [
      total,
      admins,
      disabled,
      newThisWeek,
      signups,
      active,
      queues,
      services,
      schedule,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: 'ADMIN' } }),
      this.prisma.user.count({ where: { disabledAt: { not: null } } }),
      this.prisma.user.count({
        where: { createdAt: { gte: new Date(now.getTime() - 7 * DAY_MS) } },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: activitySince(now) } },
        select: { createdAt: true },
      }),
      this.prisma.session.findMany({
        where: {
          OR: [{ createdAt: { gte: start } }, { rotatedAt: { gte: start } }],
        },
        distinct: ['userId'],
        select: { userId: true },
      }),
      // Redis-backed: an outage must not hide the user stats the admin opens this to see
      this.orEmpty('queues', () => this.queues.summary()),
      this.orEmpty('services', () => this.services()),
      this.orEmpty('schedule', () => this.schedule()),
    ])
    return {
      users: {
        total,
        admins,
        disabled,
        newThisWeek,
        activeToday: active.length,
      },
      signups: dailyCounts(
        signups.map((user) => user.createdAt),
        ACTIVITY_DAYS,
        now,
      ),
      queues,
      services,
      schedule,
    }
  }
}
