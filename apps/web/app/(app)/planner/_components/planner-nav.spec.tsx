import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { Me } from '@repo/types'

import { renderWithQuery } from '@/lib/test-utils'

import { PlannerNav } from './planner-nav'

const user = {
  id: 'u1',
  email: 'mai@example.com',
  username: null,
  name: 'Mai Anh',
  role: 'USER',
} as Me

let pathname = '/planner'
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ push: vi.fn() }),
}))
// The bell has its own spec (components/notification-bell.spec.tsx)
vi.mock('@/components/notification-bell', () => ({
  NotificationBell: () => null,
  NotificationPanel: () => null,
  UnreadBadge: () => null,
}))

describe('PlannerNav', () => {
  it('lists the planner sections and marks the overview on /planner', () => {
    renderWithQuery(<PlannerNav user={user}>page</PlannerNav>)
    for (const name of [
      'Tổng quan',
      'Lịch & Kanban',
      'Thói quen',
      'Nhật ký',
      'Ghi chú',
      'Danh sách',
      'Hoạt động',
      'Báo cáo tuần',
    ])
      expect(screen.getByRole('link', { name })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByText('page')).toBeVisible()
  })

  it('marks the section of a nested page, not the overview', () => {
    pathname = '/planner/habits'
    renderWithQuery(<PlannerNav user={user}>page</PlannerNav>)
    expect(screen.getByRole('link', { name: 'Thói quen' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
  })
})
