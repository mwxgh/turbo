import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  type TeachDashboard,
  teachDashboardQueryOptions,
} from '@/lib/queries/lingo'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { TeachOverview } from './teach-overview'

const counts = (published: number, draft = 0) => ({
  DRAFT: draft,
  NEEDS_REVIEW: 0,
  PUBLISHED: published,
  REJECTED: 0,
})

describe('TeachOverview', () => {
  it('shows the work to do, learner activity and published content', () => {
    const queryClient = createTestQueryClient()
    const dashboard: TeachDashboard = {
      items: { ...counts(30, 6), NEEDS_REVIEW: 2 },
      tests: counts(3, 1),
      lessons: counts(0),
      activeLearners: 5,
      activity: [{ date: '2026-12-04', count: 9 }],
    }
    queryClient.setQueryData(
      teachDashboardQueryOptions('TOEIC_LR').queryKey,
      dashboard,
    )
    renderWithQuery(<TeachOverview exam="TOEIC_LR" />, queryClient)

    expect(
      screen.getByRole('link', { name: /Câu nháp chờ duyệt\s*6/ }),
    ).toHaveAttribute('href', '/lingo/TOEIC_LR/teach/items')
    expect(
      screen.getByRole('link', { name: /Đề đang mở cho học viên\s*3/ }),
    ).toBeVisible()
    expect(screen.getByText('/ 4 đề')).toBeVisible()
    expect(screen.getByText('trong 14 ngày')).toBeVisible()
    expect(
      screen.getByRole('progressbar', { name: 'Câu hỏi: 79%' }),
    ).toBeVisible()
    // Nothing yet: no division by zero
    expect(
      screen.getByRole('progressbar', { name: 'Bài học: 0%' }),
    ).toBeVisible()
  })
})
