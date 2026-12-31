import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithQuery } from '@/lib/test-utils'

import { StudioNav } from './studio-nav'

let pathname = '/studio'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

describe('StudioNav', () => {
  it('lists overview, roadmaps, library and review, no generator', () => {
    renderWithQuery(<StudioNav user={null}>page</StudioNav>)
    for (const name of ['Tổng quan', 'Lộ trình', 'Thư viện', 'Ôn tập'])
      expect(screen.getByRole('link', { name })).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Tạo project' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('marks a section active on its sub-pages, the overview only on itself', () => {
    pathname = '/studio/roadmaps/backend'
    renderWithQuery(<StudioNav user={null}>page</StudioNav>)
    expect(screen.getByRole('link', { name: 'Lộ trình' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Tổng quan' })).not.toHaveAttribute(
      'aria-current',
    )
  })
})
