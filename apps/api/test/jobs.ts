import type { INestApplication } from '@nestjs/common'

import { QUEUES } from '@repo/agenda/jobs'
import { NotificationsService } from '@repo/agenda/notifications'
import { type Queue, getQueueToken } from '@repo/infra/queue'

/**
 * Does now what the worker does with the queued jobs (apps/worker/src/queue/processors), so api
 * e2e tests can check the outcome. The worker's own e2e covers the real queue → processor path.
 */
export async function drainJobs(app: INestApplication) {
  const queue = app.get<Queue>(getQueueToken(QUEUES.notifications), {
    strict: false,
  })
  const notifications = app.get(NotificationsService)
  for (const job of await queue.getJobs([
    'waiting',
    'delayed',
    'prioritized',
  ])) {
    if (job.name === 'notifications.broadcast')
      await notifications.notifyAll(
        job.data as Parameters<NotificationsService['notifyAll']>[0],
      )
    await job.remove()
  }
}
