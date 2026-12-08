import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithQuery } from '@/lib/test-utils'

import { AdminNav } from './admin-nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/users' }))

describe('AdminNav', () => {
  it('lists the admin sections, marks the current one and links to app admin areas', () => {
    renderWithQuery(<AdminNav user={null}>page</AdminNav>)
    expect(screen.getByRole('navigation', { name: 'Quản trị' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Người dùng' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(screen.getByRole('link', { name: 'Lingo Teach' })).toHaveAttribute(
      'href',
      '/teach',
    )
  })
})
