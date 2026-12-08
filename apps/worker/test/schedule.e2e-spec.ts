import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { SCHEDULE_KEYS, type ScheduledJobInfo } from '@repo/agenda/jobs'
import type { PrismaService } from '@repo/db/nest'
import { REDIS, type Redis, readHeartbeats } from '@repo/infra/redis'
import { toDateKey } from '@repo/utils'

import { JobRunner } from '../src/schedule/job-runner.service'
import { PlannerRemindersJob } from '../src/schedule/jobs/planner-reminders.job'
import { createApp } from './create-app'

describe('Worker schedule (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
  })

  afterAll(async () => {
    await app.close()
  })

  it('answers its health check with the database and Redis up', async () => {
    const res = await request(app.getHttpServer())
      .get('/worker/health')
      .expect(200)
    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'worker',
      checks: { database: 'up', redis: 'up' },
    })
  })

  it('nudges a user with an open task once a day', async () => {
    const user = await prisma.user.create({
      data: { email: `worker-${randomUUID()}@test.local` },
    })
    await prisma.plannerTask.create({
      data: {
        userId: user.id,
        title: 'Viết báo cáo',
        date: new Date(`${toDateKey(new Date())}T00:00:00Z`),
      },
    })

    const reminders = app.get(PlannerRemindersJob)
    await reminders.send('evening')
    await reminders.send('evening')

    const rows = await prisma.notification.findMany({
      where: { userId: user.id, kind: 'PLANNER_REMINDER' },
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      title: 'Còn dở hôm nay: 1 việc',
      href: '/planner/tasks',
    })
  })

  it('runs a job once per firing, whatever instance asks second', async () => {
    const runner = app.get(JobRunner)
    const name = `test.once.${randomUUID()}`
    let runs = 0
    const job = () => {
      runs += 1
      return Promise.resolve()
    }
    // Two instances of the worker hit the same firing (same minute)
    const [first, second] = await Promise.all([
      runner.run(name, job),
      runner.run(name, job),
    ])
    expect([first, second].sort()).toEqual([false, true])
    expect(runs).toBe(1)
  })

  it('reports itself alive and publishes its cron jobs for the admin', async () => {
    const redis = app.get<Redis>(REDIS)
    expect(await readHeartbeats(redis)).toContainEqual(
      expect.objectContaining({ service: 'worker' }),
    )
    const jobs = JSON.parse(
      (await redis.get(SCHEDULE_KEYS.jobs)) ?? '[]',
    ) as ScheduledJobInfo[]
    expect(jobs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'planner.reminders.evening',
          cron: '0 19 * * *',
          timeZone: 'Asia/Ho_Chi_Minh',
          nextRunAt: expect.any(String),
        }),
      ]),
    )
  })
})
