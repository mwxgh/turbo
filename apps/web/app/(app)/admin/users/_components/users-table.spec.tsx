import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_PAGE_SIZE, paginated } from '@repo/utils'

import { type AdminUser, adminUsersQueryOptions } from '@/lib/queries/admin'
import {
  chooseRowAction,
  createTestQueryClient,
  renderWithQuery,
} from '@/lib/test-utils'

import { UsersTable } from './users-table'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  setUserRole: vi.fn(() => Promise.resolve({})),
  disableUser: vi.fn(() => Promise.resolve({ data: { revoked: 1 } })),
  enableUser: vi.fn(() => Promise.resolve({})),
  revokeUserSessions: vi.fn(() => Promise.resolve({ data: { revoked: 2 } })),
}))
vi.mock('@/lib/admin-actions', () => actions)

const user = (
  id: string,
  email: string,
  extra: Partial<AdminUser> = {},
): AdminUser => ({
  id,
  email,
  username: null,
  name: null,
  role: 'USER',
  disabledAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  activeSessions: 1,
  ...extra,
})
const users = [
  user('me', 'me@test.local', { role: 'ADMIN' }),
  user('u1', 'jane@test.local', { activeSessions: 2 }),
  user('u2', 'locked@test.local', {
    disabledAt: '2026-12-05T00:00:00.000Z',
  }),
]
const firstPage = { page: 1, pageSize: DEFAULT_PAGE_SIZE }

function renderTable() {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(
    adminUsersQueryOptions(firstPage).queryKey,
    paginated(users, users.length, firstPage),
  )
  apiFetch.mockResolvedValue(paginated(users, users.length, firstPage))
  return renderWithQuery(<UsersTable currentUserId="me" />, queryClient)
}

const rowOf = (text: string) =>
  screen.getByRole('row', { name: new RegExp(text) })

describe('UsersTable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists accounts with role, lock state and sessions; no actions on oneself', () => {
    renderTable()
    expect(
      within(rowOf('jane@test.local')).getByText('Người dùng'),
    ).toBeVisible()
    expect(
      within(rowOf('locked@test.local')).getByText('Đã khoá'),
    ).toBeVisible()
    expect(within(rowOf('me@test.local')).getByText('Admin')).toBeVisible()
    expect(
      within(rowOf('me@test.local')).queryByRole('button', {
        name: 'Row actions',
      }),
    ).toBeNull()
  })

  it('locks an account after confirming', async () => {
    renderTable()
    await chooseRowAction(rowOf('jane@test.local'), 'Khoá tài khoản')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Khoá' }))
    await waitFor(() => expect(actions.disableUser).toHaveBeenCalledWith('u1'))
  })

  it('does nothing when the confirmation is cancelled', async () => {
    renderTable()
    await chooseRowAction(rowOf('jane@test.local'), 'Cấp quyền admin')
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(
      within(dialog).getByRole('button', { name: /Huỷ|Hủy|Cancel/ }),
    )
    expect(actions.setUserRole).not.toHaveBeenCalled()
  })

  it('unlocks a locked account at once', async () => {
    renderTable()
    await chooseRowAction(rowOf('locked@test.local'), 'Mở khoá')
    await waitFor(() => expect(actions.enableUser).toHaveBeenCalledWith('u2'))
  })
})
