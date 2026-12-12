import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import {
  type VnExpressArticle,
  vnexpressQueryOptions,
} from '@/lib/queries/news'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { VnExpressCard } from './vnexpress-card'

const story: VnExpressArticle = {
  id: 5155136,
  title: 'CEO Anthropic nói về AI',
  summary: 'Dario Amodei bày tỏ lo ngại.',
  url: 'https://vnexpress.net/ceo-anthropic-5155136.html',
  imageUrl: null,
  publishedAt: '2026-12-12T00:00:00.000Z',
}

function renderCard(stories: VnExpressArticle[]) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(vnexpressQueryOptions().queryKey, stories)
  queryClient.setQueryData(vnexpressQueryOptions('the-thao').queryKey, [])
  return renderWithQuery(<VnExpressCard />, queryClient)
}

describe('VnExpressCard', () => {
  it('opens a story’s summary in a modal, with the full story on VnExpress', async () => {
    renderCard([story])
    await userEvent.click(
      screen.getByRole('button', { name: /CEO Anthropic nói về AI/ }),
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'CEO Anthropic nói về AI',
    })
    expect(dialog).toHaveTextContent('Dario Amodei bày tỏ lo ngại.')
    const link = screen.getByRole('link', { name: /Đọc tiếp trên VnExpress/ })
    expect(link).toHaveAttribute('href', story.url)
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('starts on the latest news and switches feeds', async () => {
    renderCard([story])
    expect(screen.getByRole('button', { name: 'Mới nhất' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Thể thao' }))
    expect(screen.getByRole('button', { name: 'Thể thao' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(await screen.findByText('Chưa có tin mới.')).toBeVisible()
  })
})
