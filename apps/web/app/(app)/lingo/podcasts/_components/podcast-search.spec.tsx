import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithQuery } from '@/lib/test-utils'

import { PodcastSearch, marked } from './podcast-search'

const apiFetch = vi.fn((_path: string, _init?: unknown) =>
  Promise.resolve([
    {
      id: 'ep-1',
      title: 'Coffee and Climate',
      series: 'As It Is',
      matches: [{ line: 3, start: 134.6, text: 'Climate change is real.' }],
    },
  ]),
)
vi.mock('@/lib/api', () => ({
  apiFetch: (path: string, init?: unknown) => apiFetch(path, init),
}))

describe('marked', () => {
  it('marks word starts of the searched words, any case', () => {
    render(<p>{marked('Running and runners run.', '"run"')}</p>)
    expect(
      [...document.querySelectorAll('mark')].map((m) => m.textContent),
    ).toEqual(['Running', 'runners', 'run'])
  })
})

describe('PodcastSearch', () => {
  it('lists episodes with their lines, each opening the episode at that second', async () => {
    renderWithQuery(<PodcastSearch exam="EN_BASIC" />)
    await userEvent.type(
      screen.getByLabelText('Tìm trong lời podcast'),
      'climate',
    )
    const line = await screen.findByRole('link', { name: /2:14/ })
    expect(line).toHaveAttribute(
      'href',
      '/lingo/podcasts/ep-1?exam=EN_BASIC&t=134',
    )
    expect(
      screen.getByRole('link', { name: 'Coffee and Climate' }),
    ).toHaveAttribute('href', '/lingo/podcasts/ep-1?exam=EN_BASIC')
  })
})
