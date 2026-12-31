import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type StudioReview, reviewQueryOptions } from '@/lib/queries/studio'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { ReviewView } from './review-view'

const submitReview = vi.fn()
vi.mock('@/lib/studio-actions', () => ({
  submitReview: (...args: unknown[]) => submitReview(...args) as unknown,
}))

const lesson = (id: string, title: string) => ({
  id,
  slug: id,
  title,
  stage: 0,
  track: { slug: 'ts', title: 'TypeScript' },
  questions: [{ id: `${id}-q`, prompt: `${title}?`, choices: ['A', 'B'] }],
})

function renderReview(review: StudioReview) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(reviewQueryOptions().queryKey, review)
  renderWithQuery(<ReviewView />, queryClient)
}

describe('ReviewView', () => {
  beforeEach(() => vi.clearAllMocks())

  it('quizzes one due lesson at a time and says when it comes back', async () => {
    submitReview.mockResolvedValue({
      data: {
        score: 1,
        total: 1,
        passed: true,
        results: [
          { id: 'a-q', chosen: 1, answer: 1, correct: true, explanation: '' },
        ],
        nextReviewAt: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
      },
    })
    renderReview({
      due: 2,
      lessons: [lesson('a', 'Generics'), lesson('b', 'Enum')],
      upcoming: null,
    })

    expect(screen.getByText('Bài 1/2')).toBeVisible()
    await userEvent.click(screen.getByRole('radio', { name: 'B' }))
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))

    expect(submitReview).toHaveBeenCalledWith('a', [1])
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Nhớ tốt. Hỏi lại sau 3 ngày.',
    )
    // No retry in a review: the first answer counts
    expect(screen.queryByRole('button', { name: 'Làm lại' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: /Bài tiếp/ }))
    expect(screen.getByText('Bài 2/2')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Enum' })).toBeVisible()
  })

  it('says when the next review is once none is due', () => {
    renderReview({ due: 0, lessons: [], upcoming: '2026-12-10T01:00:00Z' })
    expect(
      screen.getByText(/Hôm nay không còn bài nào cần ôn\. Lần ôn tới:/),
    ).toBeVisible()
  })
})
