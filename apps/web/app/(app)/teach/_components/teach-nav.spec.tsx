import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithQuery } from '@/lib/test-utils'

import { TeachNav } from './teach-nav'

vi.mock('next/navigation', () => ({ usePathname: () => '/teach/lessons/abc' }))

describe('TeachNav', () => {
  it('lists the teacher sections, marks the current one and links back to Lingo', () => {
    renderWithQuery(<TeachNav user={null}>page</TeachNav>)
    expect(screen.getByRole('navigation', { name: 'Ra đề' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Bài học' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
    expect(
      screen.getByRole('link', { name: 'Trang học viên' }),
    ).toHaveAttribute('href', '/lingo')
  })
})
