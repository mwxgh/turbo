import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { Me } from '@repo/types'

import { UserMenu } from './user-menu'

const user = {
  id: 'u1',
  email: 'mai@example.com',
  username: null,
  name: 'Mai Anh',
  role: 'USER',
} as Me

describe('UserMenu', () => {
  it('opens account settings and sign-out from the avatar', async () => {
    render(<UserMenu user={user} />)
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
    render(<UserMenu user={{ ...user, role: 'ADMIN' }} />)
    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Quản trị' }),
    ).toHaveAttribute('href', '/admin')
  })
})
