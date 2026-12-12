import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { popularTagsQueryOptions } from '@/lib/queries/news'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { NewsTopicsDialog } from './news-topics-dialog'

const setNewsTopics = vi.fn((tags: string[]) => Promise.resolve({ data: tags }))
vi.mock('@/lib/news-actions', () => ({
  setNewsTopics: (tags: string[]) => setNewsTopics(tags),
}))

function renderDialog(onSaved = vi.fn()) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(popularTagsQueryOptions().queryKey, [
    'ai',
    'rust',
    'react',
  ])
  renderWithQuery(
    <NewsTopicsDialog topics={['ai']} onSaved={onSaved} />,
    queryClient,
  )
  return onSaved
}

const open = () =>
  userEvent.click(screen.getByRole('button', { name: 'Choose topics' }))

describe('NewsTopicsDialog', () => {
  beforeEach(() => vi.clearAllMocks())

  it('keeps picked tags as chips in the box and saves them in pick order', async () => {
    const onSaved = renderDialog()
    await open()
    // A picked tag is a chip, not a suggestion
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove #ai' }),
    )
    expect(screen.getByRole('button', { name: '#ai' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: '#rust' }))
    await userEvent.click(screen.getByRole('button', { name: '#react' }))
    expect(screen.queryByRole('button', { name: '#rust' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove #rust' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(setNewsTopics).toHaveBeenCalledWith(['rust', 'react'])
    expect(onSaved).toHaveBeenCalledWith(['rust', 'react'])
  })

  it('filters by the search; a comma picks, Backspace drops the last', async () => {
    renderDialog()
    await open()
    const input = await screen.findByLabelText('Search tags')
    await userEvent.type(input, 'ru')
    expect(screen.getByRole('button', { name: '#rust' })).toBeVisible()
    expect(screen.queryByRole('button', { name: '#react' })).toBeNull()

    await userEvent.type(input, ',')
    expect(screen.getByRole('button', { name: 'Remove #rust' })).toBeVisible()
    expect(input).toHaveValue('')

    await userEvent.type(input, '{Backspace}')
    expect(screen.queryByRole('button', { name: 'Remove #rust' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Remove #ai' })).toBeVisible()
  })

  it('goes back to the defaults', async () => {
    renderDialog()
    await open()
    await userEvent.click(
      await screen.findByRole('button', { name: 'Reset to defaults' }),
    )
    expect(setNewsTopics).toHaveBeenCalledWith([])
  })
})
