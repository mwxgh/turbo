import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { type RoadmapDetail, roadmapQueryOptions } from '@/lib/queries/studio'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { RoadmapView, duration, stepState } from './roadmap-view'

const roadmap: RoadmapDetail = {
  slug: 'frontend',
  title: 'Frontend',
  summary: 'Từ HTML tới React',
  steps: [
    {
      id: 's1',
      title: 'Ngôn ngữ',
      description: 'Nắm vững JavaScript trước',
      track: {
        slug: 'javascript',
        title: 'JavaScript',
        category: 'LANGUAGE',
        lessons: 3,
        done: 1,
        items: [
          { slug: 'bien', title: 'Biến', minutes: 10, state: 'done' },
          { slug: 'ham', title: 'Hàm', minutes: 20, state: 'started' },
          { slug: 'mang', title: 'Mảng', minutes: 45, state: 'todo' },
        ],
      },
    },
    { id: 's2', title: 'Kiểm thử', description: '', track: null },
  ],
}

describe('RoadmapView', () => {
  it('derives a step state from its lessons', () => {
    const step = roadmap.steps[0]!
    const withStates = (...states: ('done' | 'started' | 'todo')[]) => ({
      ...step,
      track: {
        ...step.track!,
        items: states.map((state, i) => ({
          slug: `${i}`,
          title: '',
          minutes: 5,
          state,
        })),
      },
    })
    expect(stepState(withStates('done', 'done'))).toBe('done')
    expect(stepState(withStates('done', 'todo'))).toBe('started')
    expect(stepState(withStates('todo', 'todo'))).toBe('todo')
    expect(stepState(roadmap.steps[1]!)).toBe('todo')
  })

  it('formats durations', () => {
    expect(duration(45)).toBe('45 phút')
    expect(duration(60)).toBe('1 giờ')
    expect(duration(65)).toBe('1 giờ 5 phút')
  })

  it('marks where the learner is and leads to the next lesson', () => {
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(roadmapQueryOptions('frontend').queryKey, roadmap)
    renderWithQuery(<RoadmapView slug="frontend" />, queryClient)

    expect(screen.getByRole('link', { name: /Học tiếp: Hàm/ })).toHaveAttribute(
      'href',
      '/studio/tracks/javascript/ham',
    )
    expect(screen.getByText('2 bước · còn khoảng 1 giờ 5 phút')).toBeVisible()
    const here = screen.getByRole('listitem', { current: 'step' })
    expect(within(here).getByText('Bạn đang ở đây')).toBeVisible()
    expect(within(here).getByRole('link', { name: /Biến/ })).toHaveAttribute(
      'href',
      '/studio/tracks/javascript/bien',
    )
    expect(
      within(here)
        .getByRole('link', { name: /Hàm/ })
        .querySelector('[aria-label]'),
    ).toHaveAttribute('aria-label', 'Đang học')
    expect(
      within(here).getByRole('link', { name: 'Xem chủ đề JavaScript' }),
    ).toHaveAttribute('href', '/studio/tracks/javascript')
    expect(screen.getByText('Chưa có bài cho bước này')).toBeInTheDocument()
  })
})
