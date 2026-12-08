import type { User } from '@repo/db'
import { defineListSpecFor } from '@repo/utils'

/** GET /api/admin/users: every account, newest first. */
export const adminUserListSpec = defineListSpecFor<User>()({
  keywordFields: ['email', 'username', 'name'],
  sortable: ['createdAt', 'email', 'username', 'role'],
  defaultSort: { field: 'createdAt', dir: 'desc' },
  filters: {
    role: { type: 'enum', values: ['USER', 'ADMIN'] },
    disabledAt: { type: 'date' },
    createdAt: { type: 'date' },
  },
})
