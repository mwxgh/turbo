import { screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { User } from '@repo/types'

import { renderWithQuery } from '@/lib/test-utils'

import { LingoNav } from './lingo-nav'

const learner = {
  id: 'u1',
  email: 'mai@example.com',
  username: null,
  name: 'Mai Anh',
  role: 'USER',
} as User

let pathname = '/lingo/TOEIC_LR/tests'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
// The bell has its own spec (components/notification-bell.spec.tsx)
vi.mock('@/components/notification-bell', () => ({
  NotificationBell: () => null,
}))

describe('LingoNav', () => {
  it('lists the learner sections and marks the exam page itself, not its parent', () => {
    renderWithQuery(<LingoNav user={learner}>page</LingoNav>)
    for (const name of [
      'Tổng quan',
      'Lộ trình',
      'Bài học',
      'Đề thi',
      'Luyện tập',
      'Sổ câu sai',
      'Lịch sử',
      'Ôn từ vựng',
      'Hỏi AI',
    ])
      expect(screen.getByRole('link', { name })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Đề thi' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Luyện tập' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(screen.queryByRole('link', { name: 'Khu ra đề' })).toBeNull()
    expect(screen.getByText('page')).toBeVisible()
  })

  it('marks lessons on a lesson page and shows the teacher site to admins', () => {
    pathname = '/lingo/lessons/abc'
    renderWithQuery(
      <LingoNav user={{ ...learner, role: 'ADMIN' }}>page</LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Bài học' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(screen.getByRole('link', { name: 'Khu ra đề' })).toBeVisible()
  })

  it('shows the app switch, where you are and the account menu', async () => {
    pathname = '/lingo/review'
    renderWithQuery(<LingoNav user={learner}>page</LingoNav>)
    const where = screen.getByRole('navigation', { name: 'Vị trí' })
    expect(where).toHaveTextContent('Lingo')
    expect(within(where).getByText('Ôn từ vựng')).toHaveAttribute(
      'aria-current',
      'page',
    )

    await userEvent.click(
      screen.getByRole('button', { name: 'Lingo: đổi ứng dụng' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: /Studio/ }),
    ).toHaveAttribute('href', '/studio')
    // Admin-only apps stay hidden from learners
    expect(screen.queryByRole('menuitem', { name: /Lingo Teach/ })).toBeNull()
    await userEvent.keyboard('{Escape}')

    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Đăng xuất' }),
    ).toBeVisible()
  })
})
