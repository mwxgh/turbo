import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Me } from '@repo/types'

import {
  notificationsQueryOptions,
  unreadCountQueryOptions,
} from '@/lib/queries/notifications'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { UserMenu } from './user-menu'

vi.mock('@/lib/notification-actions', () => ({
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}))

const user = {
  id: 'u1',
  email: 'mai@example.com',
  username: null,
  name: 'Mai Anh',
  role: 'USER',
} as Me

describe('UserMenu', () => {
  it('opens account settings and sign-out from the avatar', async () => {
    renderWithQuery(<UserMenu user={user} />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Cài đặt tài khoản' }),
    ).toHaveAttribute('href', '/account')
    expect(screen.getByRole('menuitem', { name: 'Đăng xuất' })).toBeVisible()
    expect(screen.queryByRole('menuitem', { name: 'Quản trị' })).toBeNull()
  })

  it('links admins to the admin area', async () => {
    renderWithQuery(<UserMenu user={{ ...user, role: 'ADMIN' }} />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Quản trị' }),
    ).toHaveAttribute('href', '/admin')
  })

  it('holds the bell and the theme switch for phones', async () => {
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(unreadCountQueryOptions().queryKey, { count: 2 })
    queryClient.setQueryData(notificationsQueryOptions().queryKey, {
      items: [],
      total: 0,
      totalPages: 0,
      page: 1,
      pageSize: 20,
    })
    renderWithQuery(<UserMenu user={user} />, queryClient)
    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Giao diện tối' }),
    )
    expect(document.documentElement).toHaveClass('dark')

    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', { name: /Thông báo/ }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Thông báo' }),
    ).toBeVisible()
  })
})
