import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { QUEUES } from '@repo/agenda/jobs'
import type { PrismaService } from '@repo/db/nest'
import { type Queue, getQueueToken } from '@repo/infra/queue'

import { createApp } from './create-app'

/** Polls until `check` passes (the processor runs on its own schedule). */
async function eventually(check: () => Promise<void>, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    try {
      return await check()
    } catch (error) {
      if (Date.now() > deadline) throw error
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
}

describe('Worker queue (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  let queue: Queue

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
    queue = app.get(getQueueToken(QUEUES.notifications), { strict: false })
  })

  afterAll(async () => {
    await app.close()
  })

  it('sends a queued broadcast to every user, once per dedupe key even when added twice', async () => {
    const user = await prisma.user.create({
      data: { email: `queue-${randomUUID()}@test.local` },
    })
    const key = randomUUID()
    const input = {
      kind: 'ANNOUNCEMENT' as const,
      title: 'Bảo trì tối nay',
      href: '/lingo',
      dedupeKey: `e2e:${key}`,
    }
    // What the api does (JobsService.add), twice: a retry or a double click
    await queue.add('notifications.broadcast', input)
    await queue.add('notifications.broadcast', input)

    await eventually(async () => {
      const rows = await prisma.notification.findMany({
        where: { userId: user.id, dedupeKey: `e2e:${key}` },
      })
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({
        title: 'Bảo trì tối nay',
        href: '/lingo',
      })
      expect(await queue.getWaitingCount()).toBe(0)
    })
  })
})
