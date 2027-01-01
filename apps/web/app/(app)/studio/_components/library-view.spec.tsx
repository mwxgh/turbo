import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NuqsTestingAdapter } from 'nuqs/adapters/testing'
import { describe, expect, it } from 'vitest'

import { type TrackSummary, tracksQueryOptions } from '@/lib/queries/studio'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { LibraryView } from './library-view'

const track = (
  slug: string,
  title: string,
  category: TrackSummary['category'],
): TrackSummary => ({
  id: slug,
  slug,
  title,
  category,
  summary: `Học ${title}`,
  languages: [],
  lessons: 2,
  done: 0,
  levels: [{ level: 'BASIC', lessons: 2, done: 0 }],
})

function renderLibrary(search = '') {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(tracksQueryOptions().queryKey, [
    track('typescript', 'TypeScript', 'LANGUAGE'),
    track('react', 'React', 'FRAMEWORK'),
    track('sql', 'Cơ sở dữ liệu SQL', 'DATABASE'),
  ])
  renderWithQuery(
    <NuqsTestingAdapter searchParams={search}>
      <LibraryView />
    </NuqsTestingAdapter>,
    queryClient,
  )
}

describe('LibraryView', () => {
  it('groups every track and offers a tab per group that has tracks', () => {
    renderLibrary()
    expect(screen.getByRole('heading', { name: 'Ngôn ngữ' })).toBeVisible()
    expect(screen.getByRole('link', { name: /TypeScript/ })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Tất cả' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByRole('button', { name: 'Bảo mật' })).toBeNull()
  })

  it('filters by group', async () => {
    renderLibrary()
    await userEvent.click(screen.getByRole('button', { name: 'Framework' }))
    expect(screen.getByRole('link', { name: /React/ })).toBeVisible()
    expect(screen.queryByRole('link', { name: /TypeScript/ })).toBeNull()
  })

  it('searches without Vietnamese marks', async () => {
    renderLibrary()
    await userEvent.type(screen.getByLabelText('Tìm chủ đề'), 'co so du lieu')
    expect(screen.getByRole('link', { name: /SQL/ })).toBeVisible()
    expect(screen.queryByRole('link', { name: /React/ })).toBeNull()
  })

  it('opens on the group in the URL', () => {
    renderLibrary('?category=databases')
    expect(
      screen.getByRole('button', { name: 'Cơ sở dữ liệu' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('link', { name: /React/ })).toBeNull()
  })
})
