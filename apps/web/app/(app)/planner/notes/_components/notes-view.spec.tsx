import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PlannerNote } from '@repo/types'
import { paginated } from '@repo/utils'

import { plannerListQuery } from '@/lib/planner'
import { plannerNotesQueryOptions } from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { NotesView } from './notes-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}))
vi.mock('@/app/(app)/planner/actions', () => actions)

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))

const note = (id: string, patch: Partial<PlannerNote> = {}): PlannerNote => ({
  id,
  userId: 'u',
  title: id,
  body: '',
  tag: null,
  pinned: false,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...patch,
})

const firstPage = plannerListQuery({ keyword: null, tag: null, page: 1 })

function renderNotes(notes: PlannerNote[]) {
  const queryClient = createTestQueryClient()
  const page = paginated(notes, notes.length, firstPage)
  queryClient.setQueryData(plannerNotesQueryOptions(firstPage).queryKey, page)
  apiFetch.mockResolvedValue(page)
  return renderWithQuery(<NotesView />, queryClient)
}

describe('NotesView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockResolvedValue({})
  })

  it('pins a note and shows its tag', async () => {
    renderNotes([note('Ideas', { tag: 'Ý tưởng', body: 'Learn Go' })])
    expect(screen.getByText('Learn Go')).toBeVisible()
    expect(screen.getAllByText('Ý tưởng').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Ghim lên đầu' }))
    await waitFor(() =>
      expect(actions.updateNote).toHaveBeenCalledWith('Ideas', {
        pinned: true,
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Đã ghim lên đầu')
  })

  it('filters by tag through the API list query', async () => {
    renderNotes([])
    fireEvent.click(screen.getByRole('radio', { name: 'Kế hoạch' }))
    await waitFor(() => expect(apiFetch).toHaveBeenCalled())
    const [path] = apiFetch.mock.lastCall as [string]
    const params = new URL(path, 'http://web.test').searchParams
    expect(params.get('filter')).toBe(JSON.stringify({ tag: 'Kế hoạch' }))
    expect(params.get('page')).toBe('1')
  })

  it('refuses an empty note and saves a written one', async () => {
    renderNotes([])
    fireEvent.click(screen.getByRole('button', { name: 'Ghi chú mới' }))
    const form = screen.getByLabelText('Tiêu đề').closest('form')!
    fireEvent.submit(form)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ghi chú đang trống',
    )
    fireEvent.change(screen.getByLabelText('Nội dung'), {
      target: { value: 'Buy a desk lamp' },
    })
    fireEvent.submit(form)
    await waitFor(() =>
      expect(actions.createNote).toHaveBeenCalledWith({
        title: '',
        tag: null,
        body: 'Buy a desk lamp',
      }),
    )
  })
})
