import type { Notification } from '@repo/db'
import { defineListSpecFor } from '@repo/utils'

/** GET /api/notifications: the user's own notifications (scoped by the service), newest first. */
export const notificationListSpec = defineListSpecFor<Notification>()({
  sortable: ['createdAt'],
  defaultSort: { field: 'createdAt', dir: 'desc' },
  filters: {
    kind: {
      type: 'enum',
      values: [
        'STUDY_REMINDER',
        'PLANNER_REMINDER',
        'JOB_DONE',
        'JOB_FAILED',
        'CONTENT_PUBLISHED',
        'ANNOUNCEMENT',
      ],
    },
    readAt: { type: 'date' },
  },
})
