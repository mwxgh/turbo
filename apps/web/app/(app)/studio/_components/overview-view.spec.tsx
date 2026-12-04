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

describe('OverviewView', () => {
  it('shows the totals, lessons per day, lessons to continue and roadmaps', () => {
    const queryClient = createTestQueryClient()
    const dashboard: StudioDashboard = {
      totals: {
        lessons: { done: 5, total: 40 },
        tracks: { done: 1, total: 9 },
        roadmaps: { done: 0, total: 2 },
      },
      activity: [
        { date: '2026-12-03', count: 1 },
        { date: '2026-12-04', count: 2 },
      ],
      recent: [
        {
          track: { slug: 'ts', title: 'TypeScript' },
          slug: 'types',
          title: 'Kiểu dữ liệu',
          done: false,
          updatedAt: '2026-12-04T03:00:00Z',
        },
      ],
      roadmaps: [roadmap('Frontend', 1), roadmap('Backend', 0)],
    }
    queryClient.setQueryData(dashboardQueryOptions().queryKey, dashboard)
    renderWithQuery(<OverviewView />, queryClient)

    expect(screen.getByText('/ 40 bài')).toBeVisible()
    expect(
      screen.getByRole('link', { name: /Lộ trình hoàn thành\s*0/ }),
    ).toHaveAttribute('href', '/studio/roadmaps')
    expect(screen.getByText(/bài trong 2 ngày · hôm nay 2/)).toBeVisible()
    expect(screen.getByRole('link', { name: /Kiểu dữ liệu/ })).toBeVisible()
    expect(
      screen.getByRole('progressbar', { name: 'Frontend: 25%' }),
    ).toBeVisible()
  })
})
