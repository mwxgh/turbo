import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { describe, expect, it, vi } from 'vitest'

import {
  type NewsArticle,
  newsArticleQueryOptions,
  newsQueryOptions,
  newsTopicsQueryOptions,
} from '@/lib/queries/news'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { NewsCard } from './news-card'

const article: NewsArticle = {
  id: 7,
  title: 'Signals in React',
  description: 'What changes',
  url: 'https://dev.to/a/signals',
  coverImage: null,
  tags: ['react'],
  readingMinutes: 4,
  reactions: 10,
  publishedAt: '2026-12-01T00:00:00Z',
  author: { name: 'Lan', username: 'lan', avatarUrl: '' },
}

function renderNews(articles: NewsArticle[], onUrlUpdate = vi.fn()) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(newsQueryOptions().queryKey, articles)
  queryClient.setQueryData(newsQueryOptions('ai').queryKey, [])
  queryClient.setQueryData(newsTopicsQueryOptions().queryKey, ['ai', 'rust'])
  queryClient.setQueryData(newsArticleQueryOptions(7).queryKey, {
    ...article,
    bodyMarkdown: 'Body text',
  })
  return renderWithQuery(
    <NuqsTestingAdapter onUrlUpdate={onUrlUpdate}>
      <NewsCard />
    </NuqsTestingAdapter>,
    queryClient,
  )
}

describe('NewsCard', () => {
  it('opens an article in the reader modal, in the URL', async () => {
    const onUrlUpdate = vi.fn()
    renderNews([article], onUrlUpdate)
    await userEvent.click(
      screen.getByRole('button', { name: /Signals in React/ }),
    )
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: '?article=7' }),
    )
    expect(
      await screen.findByRole('dialog', { name: 'Signals in React' }),
    ).toBeVisible()
    expect(screen.getByText('Body text')).toBeVisible()
    expect(screen.getByText('Lan · 4 min read')).toBeVisible()
  })

  it('shows the user’s topics as tabs, with the picker', () => {
    renderNews([article])
    for (const name of ['All', '#ai', '#rust'])
      expect(screen.getByRole('button', { name })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Choose topics' })).toBeVisible()
  })

  it('switches the topic in the URL', async () => {
    const onUrlUpdate = vi.fn()
    renderNews([article], onUrlUpdate)
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: '#ai' }))
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: '?tag=ai' }),
    )
    expect(await screen.findByText('No news today.')).toBeVisible()
    expect(screen.getByRole('button', { name: '#ai' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})
