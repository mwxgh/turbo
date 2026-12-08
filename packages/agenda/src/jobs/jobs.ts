import type { NotificationInput } from '../notifications/notifications.service.js'

/** BullMQ queues, one per app or concern (ADR 0040). */
export const QUEUES = { notifications: 'notifications' } as const
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES]

/**
 * Every background job: `<app>.<what>` → its payload. The api adds them (`JobsService.add`), the
 * worker processes them (`apps/worker/src/queue/processors`); both read this type, so a payload
 * one side changes alone fails `check-types`. Payloads are JSON (no Date, no class instances).
 */
export interface JobPayloads {
  /** The same notification for every user (announcements, new content) */
  'notifications.broadcast': NotificationInput
}
export type JobName = keyof JobPayloads

/** Which queue each job goes to. */
export const JOB_QUEUES: { [N in JobName]: QueueName } = {
  'notifications.broadcast': QUEUES.notifications,
}
