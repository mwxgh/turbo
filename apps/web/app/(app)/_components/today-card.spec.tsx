import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { AgendaItem } from '@/lib/queries/planner'
import { plannerAgendaQueryOptions } from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { TodayCard } from './today-card'

function renderToday(items: AgendaItem[]) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerAgendaQueryOptions().queryKey, items)
  return renderWithQuery(<TodayCard />, queryClient)
}

describe('TodayCard', () => {
  it('lists today across the apps, open ones counted, done ones struck', () => {
    renderToday([
      {
        app: 'lingo',
        key: 'lingo:review',
        title: '32 thẻ từ vựng cần ôn',
        short: '32 thẻ',
        href: '/lingo/review',
        done: false,
      },
      {
        app: 'studio',
        key: 'studio:lesson',
        title: 'Đã học Studio hôm nay',
        short: '1 bài học',
        href: '/studio',
        done: true,
      },
    ])
    expect(screen.getByText('1 left')).toBeVisible()
    expect(
      screen.getByRole('link', { name: '32 thẻ từ vựng cần ôn' }),
    ).toHaveAttribute('href', '/lingo/review')
    expect(screen.getByText('Đã học Studio hôm nay')).toHaveClass(
      'line-through',
    )
  })

  it('says so when nothing is due', () => {
    renderToday([])
    expect(screen.getByText(/Nothing due today/)).toBeVisible()
  })
})
