import { createEvent, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PlannerTask } from '@repo/types'

import { plannerBoardQueryOptions } from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { TaskBoard } from './task-board'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  createTask: vi.fn(),
  updateTask: vi.fn(),
  deleteTask: vi.fn(),
}))
vi.mock('@/app/(app)/planner/actions', () => actions)

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))

const task = (id: string, patch: Partial<PlannerTask> = {}) =>
  ({
    id,
    title: id,
    note: null,
    status: 'TODO',
    priority: 'MEDIUM',
    color: 'sky',
    date: null,
    startMinute: null,
    durationMinutes: 60,
    position: 1,
    repeat: null,
    completedAt: null,
    ...patch,
  }) as PlannerTask

/** jsdom has no DataTransfer: a minimal one that carries the dragged id. */
function drag(source: HTMLElement, target: HTMLElement) {
  const data = new Map<string, string>()
  const dataTransfer = {
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type) ?? '',
    types: ['application/x-planner-task'],
    effectAllowed: 'all',
    dropEffect: 'none',
  }
  fireEvent.dragStart(source, { dataTransfer })
  fireEvent.dragOver(target, { dataTransfer })
  fireEvent(target, createEvent.drop(target, { dataTransfer }))
}

function renderBoard(tasks: PlannerTask[]) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerBoardQueryOptions().queryKey, tasks)
  apiFetch.mockResolvedValue(tasks)
  return renderWithQuery(<TaskBoard />, queryClient)
}

describe('TaskBoard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    actions.updateTask.mockResolvedValue({})
  })

  it('shows the tasks in their status column', () => {
    renderBoard([
      task('Write report'),
      task('Review', { status: 'DOING' }),
      task('Shipped', { status: 'DONE' }),
    ])
    for (const [column, title] of [
      ['Cần làm', 'Write report'],
      ['Đang làm', 'Review'],
      ['Hoàn thành', 'Shipped'],
    ])
      expect(screen.getByRole('region', { name: column })).toHaveTextContent(
        title!,
      )
  })

  it('changes the status by dragging a card to another column', async () => {
    renderBoard([task('Write report'), task('Review', { status: 'DOING' })])
    const card = screen.getByText('Write report').closest('[draggable]')!
    drag(card as HTMLElement, screen.getByRole('region', { name: 'Đang làm' }))
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Write report', {
        status: 'DOING',
        position: 2,
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Chuyển sang Đang làm')
  })

  it('ticks a card off', async () => {
    renderBoard([task('Call')])
    fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu hoàn thành' }))
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Call', {
        status: 'DONE',
      }),
    )
  })
})
