import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  type StudioDashboard,
  dashboardQueryOptions,
} from '@/lib/queries/studio'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { OverviewView } from './overview-view'

const roadmap = (slug: string, done: number) => ({
  slug,
  title: slug,
  summary: '',
  steps: 2,
  lessons: 4,
  done,
})

const base: StudioDashboard = {
  next: {
    roadmap: { slug: 'frontend', title: 'Frontend' },
    step: 'JavaScript',
    track: { slug: 'js', title: 'JavaScript' },
    lesson: { slug: 'closures', title: 'Closure', minutes: 15 },
  },
  review: { due: 3 },
  streak: {
    current: 4,
    best: 9,
    studiedToday: false,
    idleDays: 1,
    week: Array.from({ length: 7 }, (_, i) => ({
      date: `2026-12-0${i + 1}`,
      studied: i > 2,
    })),
  },
  lessons: { done: 5, total: 40 },
  activity: [
    { date: '2026-12-06', count: 1 },
    { date: '2026-12-07', count: 2 },
  ],
  roadmaps: [roadmap('Frontend', 1), roadmap('Backend', 0)],
}

function renderOverview(dashboard: StudioDashboard) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(dashboardQueryOptions().queryKey, dashboard)
  renderWithQuery(<OverviewView />, queryClient)
}

describe('OverviewView', () => {
  it('puts the next lesson first, then reviews, streak and roadmaps', () => {
    renderOverview(base)

    expect(screen.getByRole('heading', { name: 'Closure' })).toBeVisible()
    expect(screen.getByText('Học tiếp · Frontend · JavaScript')).toBeVisible()
    expect(screen.getByRole('link', { name: /Học bài này/ })).toHaveAttribute(
      'href',
      '/studio/tracks/js/closures',
    )
    expect(
      screen.getByRole('link', { name: /Cần ôn hôm nay\s*3/ }),
    ).toHaveAttribute('href', '/studio/review')
    expect(screen.getByText('ngày · dài nhất 9')).toBeVisible()
    expect(screen.getByText('nghỉ 1 ngày')).toBeVisible()
    expect(
      screen.getByRole('progressbar', { name: 'Frontend: 25%' }),
    ).toBeVisible()
  })

  it('asks to pick a roadmap when there is nothing to continue', () => {
    renderOverview({ ...base, next: null, lessons: { done: 0, total: 40 } })

    expect(
      screen.getByRole('heading', { name: 'Bắt đầu từ đâu?' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Backend' })).toHaveAttribute(
      'href',
      '/studio/roadmaps/Backend',
    )
  })
})
