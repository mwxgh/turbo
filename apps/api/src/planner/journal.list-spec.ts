import { type PlannerJournalEntry, PlannerMood } from '@repo/db'
import { defineListSpecFor } from '@repo/utils'

/** GET /api/planner/journal: the user's own entries (scoped by the service), newest day first. */
export const journalListSpec = defineListSpecFor<PlannerJournalEntry>()({
  keywordFields: ['title', 'body'],
  sortable: ['date', 'createdAt'],
  defaultSort: { field: 'date', dir: 'desc' },
  filters: {
    mood: { type: 'enum', values: Object.values(PlannerMood) },
  },
})
