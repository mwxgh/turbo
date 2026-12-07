import type { PlannerActivity, PlannerTask } from '@repo/db'
import { defineListSpecFor } from '@repo/utils'

/** GET /api/planner/tasks/list: the user's own tasks (scoped to the user by the service). */
export const plannerListSpec = defineListSpecFor<PlannerTask>()({
  keywordFields: ['title', 'note'],
  sortable: ['title', 'date', 'priority', 'status', 'createdAt', 'updatedAt'],
  defaultSort: { field: 'updatedAt', dir: 'desc' },
  // `date` is a calendar day stored at UTC midnight (`@db.Date`): its day filters must use UTC
  // day bounds, or they shift by one day. So no instant (`createdAt`) filter in this spec.
  timeZone: 'UTC',
  filters: {
    status: { type: 'enum', values: ['TODO', 'DOING', 'DONE'] },
    priority: { type: 'enum', values: ['LOW', 'MEDIUM', 'HIGH'] },
    color: { type: 'string' },
    date: { type: 'date' },
  },
})

/** GET /api/planner/activity: the user's own change log (scoped to the user by the service). */
export const activityListSpec = defineListSpecFor<PlannerActivity>()({
  keywordFields: ['title'],
  sortable: ['createdAt'],
  defaultSort: { field: 'createdAt', dir: 'desc' },
  filters: {
    action: { type: 'enum', values: ['CREATED', 'UPDATED', 'DELETED'] },
  },
})
