import { QUEUES } from '@repo/agenda/jobs'
import { NotificationsService } from '@repo/agenda/notifications'
import { Processor } from '@repo/infra/queue'

import { type JobHandlers, JobProcessor } from '../job-processor'

/** Notifications for every user, queued by the api (`NotificationsService.broadcast`). */
@Processor(QUEUES.notifications, { concurrency: 2 })
export class NotificationsProcessor extends JobProcessor<'notifications.broadcast'> {
  constructor(private readonly notifications: NotificationsService) {
    super()
  }

  protected get handlers(): JobHandlers<'notifications.broadcast'> {
    return {
      // Safe to retry: the dedupe key (when set) keeps one row per user
      'notifications.broadcast': async (input) =>
        `${(await this.notifications.notifyAll(input)).length} sent`,
    }
  }
}
