import { render, screen } from '@testing-library/react'
import { BookOpen } from 'pulsoicon-react'
import { describe, expect, it } from 'vitest'

import { ActivityChart, Panel, ProgressRow, StatCard } from './dashboard'

describe('dashboard blocks', () => {
  it('draws a bar per day with the total and today', () => {
    render(
      <ActivityChart
        unit="bài"
        data={[
          { date: '2026-12-02', count: 2 },
          { date: '2026-12-03', count: 0 },
          { date: '2026-12-04', count: 1 },
        ]}
      />,
    )
    expect(screen.getByText('3')).toBeVisible()
    expect(screen.getByText(/trong 3 ngày · hôm nay 1/)).toBeVisible()
    const days = screen.getAllByRole('listitem')
    expect(days).toHaveLength(3)
    expect(days[0]).toHaveTextContent('02/12: 2 bài')
  })

  it('makes a stat card a link only with href', () => {
    render(
      <>
        <StatCard icon={BookOpen} label="Bài" value={4} href="/x" />
        <StatCard icon={BookOpen} label="Chuỗi" value={2} hint="ngày" />
      </>,
    )
    expect(screen.getByRole('link', { name: /Bài\s*4/ })).toHaveAttribute(
      'href',
      '/x',
    )
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByText('ngày')).toBeVisible()
  })

  it('titles a panel and its progress rows', () => {
    render(
      <Panel title="Lộ trình" action={{ href: '/r', label: 'Xem tất cả' }}>
        <ProgressRow label="Frontend" value={0.25} detail="1/4 bài" />
      </Panel>,
    )
    expect(screen.getByRole('region', { name: 'Lộ trình' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Xem tất cả' })).toHaveAttribute(
      'href',
      '/r',
    )
    expect(
      screen.getByRole('progressbar', { name: 'Frontend: 25%' }),
    ).toBeVisible()
  })
})
