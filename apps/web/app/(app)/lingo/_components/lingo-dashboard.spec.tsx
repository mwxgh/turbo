import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { type Dashboard, dashboardQueryOptions } from '@/lib/queries/lingo'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { LingoDashboard } from './lingo-dashboard'

const dashboard: Dashboard = {
  goal: { targetScore: 650, examDate: null, newCardsPerDay: 20 },
  review: { due: 3, new: 5 },
  totals: { attempts: 2, answered: 40, accuracy: 0.7 },
  parts: [],
  weakTags: [
    {
      tag: 'inference',
      label: 'Suy luận',
      correct: 2,
      total: 5,
      accuracy: 0.4,
    },
  ],
  streak: 4,
  activity: [
    { date: '2026-12-03', count: 10 },
    { date: '2026-12-04', count: 30 },
  ],
  roadmap: {
    target: 650,
    estimate: 480,
    stage: { title: 'Tăng tốc', goal: 'Lên 550', progress: 0.5 },
    week: { week: 3, title: 'Part 2' },
  },
  lessons: { done: 2, total: 8, next: { id: 'nghe-p1', title: 'Nghe Part 1' } },
  daily: null,
  recentAttempts: [
    {
      id: 'a1',
      mode: 'PRACTICE',
      parts: ['P5'],
      total: 10,
      correct: 7,
      submittedAt: '2026-12-04T03:00:00Z',
    },
  ],
}

function renderDashboard(data: Dashboard) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(dashboardQueryOptions('TOEIC_LR').queryKey, data)
  return renderWithQuery(
    <LingoDashboard exam="TOEIC_LR" name="TOEIC L&R" />,
    queryClient,
  )
}

describe('LingoDashboard', () => {
  it('leads to the daily session of a course', () => {
    renderDashboard({
      ...dashboard,
      roadmap: null,
      daily: { done: 1, total: 4 },
    })
    const section = screen.getByRole('region', { name: 'Buổi học hôm nay' })
    expect(section).toHaveTextContent('xong 1/4 phần')
    expect(screen.getByRole('link', { name: 'Học tiếp' })).toHaveAttribute(
      'href',
      '/lingo/today?exam=TOEIC_LR',
    )
  })

  it('shows today, activity, roadmap, course, weak spots and recent tests', () => {
    renderDashboard(dashboard)
    expect(
      screen.getByRole('heading', { name: 'TOEIC L&R', level: 1 }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Ôn ngay' })).toHaveAttribute(
      'href',
      '/lingo/review?exam=TOEIC_LR',
    )
    expect(screen.getByText('480')).toBeVisible()
    expect(screen.getByText(/câu trong 2 ngày · hôm nay 30/)).toBeVisible()
    expect(
      screen.getByRole('progressbar', { name: 'Tăng tốc: 50%' }),
    ).toBeVisible()
    expect(screen.getByText('Tuần 3: Part 2')).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Học tiếp: Nghe Part 1' }),
    ).toHaveAttribute('href', '/lingo/lessons/nghe-p1?exam=TOEIC_LR')
    expect(
      screen.getByRole('progressbar', { name: 'Suy luận: 40%' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: /Part 5/ })).toHaveAttribute(
      'href',
      '/lingo/attempts/a1',
    )
  })

  it('has no score or roadmap for a course that is not an exam', () => {
    renderDashboard({ ...dashboard, roadmap: null })
    expect(screen.getByText('Từ mới mỗi ngày')).toBeVisible()
    expect(screen.queryByText('Điểm dự đoán')).toBeNull()
    expect(screen.queryByText('Lộ trình')).toBeNull()
  })

  it('guides a new learner', () => {
    renderDashboard({
      ...dashboard,
      weakTags: [],
      recentAttempts: [],
      roadmap: { target: 650, estimate: null, stage: null, week: null },
      lessons: { done: 0, total: 0, next: null },
    })
    expect(screen.getByText(/bài kiểm tra đầu vào/)).toBeVisible()
    expect(screen.getByText(/Chưa có bài học/)).toBeVisible()
    expect(screen.getByText(/Chưa có bài nào/)).toBeVisible()
  })
})
