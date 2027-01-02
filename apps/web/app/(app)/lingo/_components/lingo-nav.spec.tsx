import { screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Me } from '@repo/types'

import { renderWithQuery } from '@/lib/test-utils'

import { LingoNav } from './lingo-nav'

const EXAMS = [
  {
    code: 'TOEIC_LR',
    name: 'TOEIC',
    kind: 'EXAM' as const,
    language: 'en',
    available: true,
  },
  {
    code: 'EN_BASIC',
    name: 'Tiếng Anh cơ bản',
    kind: 'COURSE' as const,
    language: 'en',
    available: true,
  },
]
const learner = {
  id: 'u1',
  email: 'mai@example.com',
  username: null,
  name: 'Mai Anh',
  role: 'USER',
} as Me

let pathname = '/lingo/TOEIC_LR/tests'
let search = ''
vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}))
// The bell has its own spec (components/notification-bell.spec.tsx)
vi.mock('@/components/notification-bell', () => ({
  NotificationBell: () => null,
  NotificationPanel: () => null,
  UnreadBadge: () => null,
}))

describe('LingoNav', () => {
  it('lists the learner sections and marks the exam page itself, not its parent', () => {
    renderWithQuery(
      <LingoNav exams={EXAMS} user={learner}>
        page
      </LingoNav>,
    )
    for (const name of [
      'Tổng quan',
      'Lộ trình',
      'Bài học',
      'Podcast',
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
    expect(screen.queryByText('Khu ra đề')).toBeNull()
    expect(screen.getByText('page')).toBeVisible()
  })

  it('shows the course menu only once a course is chosen', () => {
    pathname = '/lingo'
    const { unmount } = renderWithQuery(
      <LingoNav exams={EXAMS} user={learner}>
        page
      </LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Chọn ngôn ngữ' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('link', { name: 'Đề thi' })).toBeNull()
    unmount()

    search = 'exam=TOEIC_LR'
    renderWithQuery(
      <LingoNav exams={EXAMS} user={learner}>
        page
      </LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    // The menu stays on this course: another one is picked from /lingo
    expect(screen.queryByRole('link', { name: 'Đổi khoá học' })).toBeNull()
    search = ''
  })

  it('has no tests or roadmap in a course, and keeps it on pages without one', () => {
    pathname = '/lingo/lessons'
    search = 'exam=EN_BASIC'
    const { unmount } = renderWithQuery(
      <LingoNav exams={EXAMS} user={learner}>
        page
      </LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Bài học' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.queryByRole('link', { name: 'Đề thi' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Lộ trình' })).toBeNull()

    pathname = '/lingo/chat'
    search = ''
    unmount()
    renderWithQuery(
      <LingoNav exams={EXAMS} user={learner} last="EN_BASIC">
        page
      </LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Luyện tập' })).toHaveAttribute(
      'href',
      '/lingo/EN_BASIC',
    )
  })

  it('marks lessons on a lesson page and shows admins the teacher pages of the course', () => {
    pathname = '/lingo/lessons/abc'
    renderWithQuery(
      <LingoNav exams={EXAMS} user={{ ...learner, role: 'ADMIN' }}>
        page
      </LingoNav>,
    )
    expect(screen.getByRole('link', { name: 'Bài học' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(screen.getByText('Khu ra đề')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Ngân hàng câu hỏi' }),
    ).toHaveAttribute('href', '/lingo/TOEIC_LR/teach/items')
    expect(screen.getByRole('link', { name: 'Bộ đề' })).toHaveAttribute(
      'href',
      '/lingo/TOEIC_LR/teach/tests',
    )
  })

  it('opens a course that is not out yet for admins, with its teacher pages only', () => {
    pathname = '/lingo/JLPT/teach'
    const jlpt = {
      code: 'JLPT',
      name: 'JLPT',
      kind: 'EXAM' as const,
      language: 'ja',
      available: false,
    }
    renderWithQuery(
      <LingoNav exams={[...EXAMS, jlpt]} user={{ ...learner, role: 'ADMIN' }}>
        page
      </LingoNav>,
    )
    expect(
      screen.getByRole('link', { name: 'Tổng quan ra đề' }),
    ).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: 'Luyện tập' })).toBeNull()
  })

  it('shows the home logo, the apps menu, where you are and the account menu', async () => {
    pathname = '/lingo/review'
    renderWithQuery(
      <LingoNav exams={EXAMS} user={learner}>
        page
      </LingoNav>,
    )
    const where = screen.getByRole('navigation', { name: 'Vị trí' })
    expect(where).toHaveTextContent('Lingo')
    expect(within(where).getByText('Ôn từ vựng')).toHaveAttribute(
      'aria-current',
      'page',
    )

    // The sidebar head is the product mark, back to the home page
    expect(
      screen.getByRole('link', { name: 'Turbo Dev: trang chủ' }),
    ).toHaveAttribute('href', '/')

    // Phones: the apps drop down from the menu button
    await userEvent.click(screen.getByRole('button', { name: 'Menu ứng dụng' }))
    expect(
      await screen.findByRole('menuitem', { name: /Studio/ }),
    ).toHaveAttribute('href', '/studio')
    // Account settings live in the account menu, not the apps menu
    expect(
      screen.queryByRole('menuitem', { name: 'Cài đặt tài khoản' }),
    ).toBeNull()
    await userEvent.keyboard('{Escape}')

    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Đăng xuất' }),
    ).toBeVisible()
    expect(
      screen.getByRole('menuitem', { name: 'Cài đặt tài khoản' }),
    ).toHaveAttribute('href', '/account')
    expect(screen.queryByRole('menuitem', { name: 'Quản trị' })).toBeNull()
  })

  it('links admins to the admin area from the account menu', async () => {
    renderWithQuery(
      <LingoNav exams={EXAMS} user={{ ...learner, role: 'ADMIN' }}>
        page
      </LingoNav>,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Tài khoản: Mai Anh' }),
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Quản trị' }),
    ).toHaveAttribute('href', '/admin')
  })
})
