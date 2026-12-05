import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { lastDays } from '@/lib/planner'
import {
  type HabitWithDays,
  plannerHabitsQueryOptions,
} from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { HabitsView } from './habits-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  createHabit: vi.fn(),
  updateHabit: vi.fn(),
  deleteHabit: vi.fn(),
  setHabitDay: vi.fn(),
}))
vi.mock('@/app/(app)/planner/actions', () => actions)

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))

const days = lastDays(7)
const habit: HabitWithDays = {
  id: 'h1',
  userId: 'u',
  name: 'Read',
  why: 'Calm evenings',
  color: 'emerald',
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  days: [days[5]!],
  streak: { current: 1, best: 3 },
}

function renderHabits(habits: HabitWithDays[]) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerHabitsQueryOptions().queryKey, habits)
  apiFetch.mockResolvedValue(habits)
  return renderWithQuery(<HabitsView />, queryClient)
}

describe('HabitsView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockResolvedValue({})
  })

  it('shows the last seven days and fixes a past one', async () => {
    renderHabits([habit])
    expect(screen.getByText('Calm evenings')).toBeVisible()
    expect(screen.getByText(/1 ngày liền · dài nhất 3 · 1\/30/)).toBeVisible()
    const boxes = screen.getAllByRole('checkbox')
    expect(boxes).toHaveLength(7)
    expect(boxes[5]).toBeChecked()

    fireEvent.click(boxes[0]!)
    await waitFor(() =>
      expect(actions.setHabitDay).toHaveBeenCalledWith('h1', days[0], true),
    )
    fireEvent.click(boxes[5]!)
    await waitFor(() =>
      expect(actions.setHabitDay).toHaveBeenCalledWith('h1', days[5], false),
    )
  })

  it('adds a habit', async () => {
    renderHabits([])
    expect(screen.getByText(/Chưa có thói quen nào/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Thêm thói quen' }))
    fireEvent.change(screen.getByLabelText('Tên thói quen'), {
      target: { value: 'Walk 30 minutes' },
    })
    fireEvent.click(screen.getByRole('radio', { name: 'sky' }))
    fireEvent.submit(screen.getByLabelText('Tên thói quen').closest('form')!)
    await waitFor(() =>
      expect(actions.createHabit).toHaveBeenCalledWith({
        name: 'Walk 30 minutes',
        why: null,
        color: 'sky',
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Đã thêm thói quen')
  })
})
