import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PlannerJournalEntry } from '@repo/types'
import { paginated } from '@repo/utils'

import { JOURNAL_PROMPTS, plannerListQuery, todayKey } from '@/lib/planner'
import { plannerJournalQueryOptions } from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { JournalView } from './journal-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
}))
vi.mock('@/app/(app)/planner/actions', () => actions)

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))

const entry: PlannerJournalEntry = {
  id: 'e1',
  userId: 'u',
  date: '2026-12-04T00:00:00.000Z',
  mood: 'TOUGH',
  title: 'Long day',
  body: 'Three meetings in a row.',
  prompt: null,
  createdAt: '2026-12-04T12:00:00Z',
  updatedAt: '2026-12-04T12:00:00Z',
}

function renderJournal(entries: PlannerJournalEntry[]) {
  const query = plannerListQuery({ keyword: null, mood: null, page: 1 })
  const queryClient = createTestQueryClient()
  const page = paginated(entries, entries.length, query)
  queryClient.setQueryData(plannerJournalQueryOptions(query).queryKey, page)
  apiFetch.mockResolvedValue(page)
  return renderWithQuery(<JournalView />, queryClient)
}

describe('JournalView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockResolvedValue({})
  })

  it('shows entries with their day and mood', () => {
    renderJournal([entry])
    expect(screen.getByText('Long day')).toBeVisible()
    expect(screen.getByText('Three meetings in a row.')).toBeVisible()
    expect(screen.getByText(/04\/12\/2026/)).toBeVisible()
    expect(screen.getAllByText('Mệt').length).toBeGreaterThan(0)
  })

  it('writes an entry for today from a prompt', async () => {
    renderJournal([])
    fireEvent.click(screen.getByRole('button', { name: 'Viết nhật ký' }))
    fireEvent.click(screen.getByRole('button', { name: 'Dùng gợi ý' }))
    fireEvent.change(screen.getByLabelText('Nội dung'), {
      target: { value: 'Finished the planner.' },
    })
    fireEvent.submit(screen.getByLabelText('Nội dung').closest('form')!)
    await waitFor(() => expect(actions.createEntry).toHaveBeenCalled())
    const [input] = actions.createEntry.mock.lastCall as [
      Record<string, unknown>,
    ]
    expect(input).toMatchObject({
      date: todayKey(),
      mood: 'OKAY',
      title: null,
      body: 'Finished the planner.',
    })
    expect(JOURNAL_PROMPTS).toContain(input.prompt)
    expect(toast.success).toHaveBeenCalledWith('Đã lưu nhật ký')
  })
})
