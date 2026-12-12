import { screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Me } from '@repo/types'

import { renderWithQuery } from '@/lib/test-utils'

import { HeaderEnd } from './app-nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/studio' }))
// The bell has its own spec
vi.mock('@/components/notification-bell', () => ({
  NotificationBell: () => null,
}))

const user = { id: 'u1', name: 'Mai Anh', role: 'USER' } as Me

describe('HeaderEnd', () => {
  it('lists the apps, marks the current one, and opens Support in a modal', async () => {
    renderWithQuery(<HeaderEnd user={user} />)
    const apps = screen.getByRole('navigation', { name: 'Ứng dụng' })
    expect(within(apps).getByRole('link', { name: 'Studio' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(apps).getByRole('link', { name: 'Planner' })).toBeVisible()

    await userEvent.click(within(apps).getByRole('button', { name: 'Support' }))
    expect(
      await screen.findByRole('dialog', { name: 'Buy me a coffee' }),
    ).toBeVisible()
  })
})
