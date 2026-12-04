import type { PlannerNote } from '@repo/db'
import { defineListSpecFor } from '@repo/utils'

/** GET /api/planner/notes: the user's own notes (scoped by the service), pinned first, then this sort. */
export const notesListSpec = defineListSpecFor<PlannerNote>()({
  keywordFields: ['title', 'body'],
  sortable: ['updatedAt', 'createdAt', 'title'],
  defaultSort: { field: 'updatedAt', dir: 'desc' },
  filters: {
    tag: { type: 'string' },
    pinned: { type: 'boolean' },
  },
})
