import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { type TrackSummary, tracksQueryOptions } from '@/lib/queries/studio'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { CategoryView } from './category-view'

const javascript: TrackSummary = {
  id: 'js',
  slug: 'javascript',
  category: 'LANGUAGE',
  title: 'JavaScript',
  summary: 'Ngôn ngữ của web',
  languages: [],
  lessons: 12,
  done: 7,
  levels: [
    { level: 'BASIC', lessons: 6, done: 6 },
    { level: 'ADVANCED', lessons: 6, done: 1 },
  ],
}

describe('CategoryView', () => {
  it('shows one card per track with a progress row per level, easiest first', () => {
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(tracksQueryOptions().queryKey, [javascript])
    renderWithQuery(<CategoryView segment="languages" />, queryClient)

    const card = screen.getByRole('link', { name: /JavaScript/ })
    expect(card).toHaveAttribute('href', '/studio/tracks/javascript')
    const rows = [...card.querySelectorAll('li')]
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent(/^Cơ bản.*6\/6 bài$/)
    expect(rows[1]).toHaveTextContent(/^Nâng cao.*1\/6 bài$/)
  })

  it('filters frameworks by language and links to the language', async () => {
    const card = (
      slug: string,
      category: TrackSummary['category'],
      languages: string[] = [],
    ): TrackSummary => ({
      ...javascript,
      id: slug,
      slug,
      category,
      title: slug,
      languages: languages.map((l) => ({ slug: l, title: l })),
    })
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(tracksQueryOptions().queryKey, [
      card('javascript', 'LANGUAGE'),
      card('python', 'LANGUAGE'),
      card('go', 'LANGUAGE'),
      card('nextjs', 'FRAMEWORK', ['typescript', 'javascript']),
      card('django', 'FRAMEWORK', ['python']),
    ])
    renderWithQuery(<CategoryView segment="frameworks" />, queryClient)

    const filter = screen.getByRole('group', { name: 'Lọc theo ngôn ngữ' })
    // Only published languages that have a framework
    expect(
      within(filter)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Tất cả', 'javascript', 'python'])
    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(screen.getByRole('link', { name: /nextjs/ })).toHaveTextContent(
      /Ngôn ngữ:typescriptjavascript/,
    )

    await userEvent.click(
      within(filter).getByRole('button', { name: 'python' }),
    )
    expect(
      within(filter).getByRole('button', { name: 'python' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('link', { name: /nextjs/ })).toBeNull()
    expect(
      screen.getByRole('link', { name: /Học python \(7\/12 bài\)/ }),
    ).toHaveAttribute('href', '/studio/tracks/python')
  })
})
