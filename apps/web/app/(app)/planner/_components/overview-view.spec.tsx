import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PlannerTask } from '@repo/types'

import {
  type PlannerDashboard,
  plannerDashboardQueryOptions,
} from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { OverviewView } from './overview-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  updateTask: vi.fn(),
  setHabitDay: vi.fn(),
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
}))
vi.mock('@/app/(app)/planner/actions', () => actions)

const { toast } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))

const TODAY = '2026-12-05'
const task = (id: string, patch: Partial<PlannerTask> = {}) =>
  ({
    id,
    title: id,
    status: 'TODO',
    color: 'sky',
    date: `${TODAY}T00:00:00.000Z`,
    startMinute: null,
    durationMinutes: 60,
    ...patch,
  }) as PlannerTask

const dashboard: PlannerDashboard = {
  today: TODAY,
  stats: {
    tasksToday: { done: 1, total: 2 },
    overdue: 3,
    habitsToday: { done: 0, total: 1 },
    streak: { current: 4, best: 9 },
  },
  activity: [{ date: TODAY, count: 1 }],
  week: [
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ].map((date) => ({ date, total: 0, done: 0, active: false, mood: null })),
  tasks: [task('Write report', { status: 'DONE' }), task('Call the bank')],
  upcoming: [task('Dentist', { date: '2026-12-07T00:00:00.000Z' })],
  habits: [
    { id: 'h1', name: 'Read', color: 'emerald', doneToday: false, streak: 2 },
  ],
  checkin: null,
  pinnedNotes: [
    {
      id: 'n1',
      userId: 'u',
      title: 'Goals 2027',
      body: 'Run a 10k',
      tag: null,
      pinned: true,
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ],
  agenda: [
    {
      app: 'planner',
      key: 'planner:tasks',
      title: '1 việc hôm nay',
      short: '1 việc',
      href: '/planner/tasks',
      done: false,
    },
    {
      app: 'lingo',
      key: 'lingo:review',
      title: '32 thẻ từ vựng cần ôn',
      short: '32 thẻ',
      href: '/lingo/review',
      done: false,
      progress: { done: 8, total: 40 },
    },
  ],
}

function renderOverview() {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerDashboardQueryOptions().queryKey, dashboard)
  apiFetch.mockResolvedValue(dashboard)
  return renderWithQuery(<OverviewView />, queryClient)
}

describe('OverviewView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockResolvedValue({})
  })

  it('shows today’s numbers, tasks, week, coming up and pinned notes', () => {
    renderOverview()
    expect(screen.getByText('/ 2 đã xong')).toBeVisible()
    expect(screen.getByRole('link', { name: /Quá hạn\s*3/ })).toHaveAttribute(
      'href',
      '/planner/tasks?view=board',
    )
    expect(screen.getByText('ngày · dài nhất 9')).toBeVisible()
    expect(screen.getByRole('checkbox', { name: 'Write report' })).toBeChecked()
    expect(screen.getByRole('link', { name: /Dentist/ })).toHaveAttribute(
      'href',
      '/planner/tasks?view=day&date=2026-12-07',
    )
    expect(screen.getByText('Goals 2027')).toBeVisible()
    // Other apps' day; the planner's own tasks are already above
    expect(
      screen.getByRole('link', { name: /32 thẻ từ vựng cần ôn\s*8\/40/ }),
    ).toHaveAttribute('href', '/lingo/review')
    expect(screen.queryByText('1 việc hôm nay')).toBeNull()
    expect(screen.getByRole('link', { name: /T7 05\/12/ })).toHaveAttribute(
      'aria-current',
      'date',
    )
  })

  it('ticks a task and a habit of today', async () => {
    renderOverview()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Call the bank' }))
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Call the bank', {
        status: 'DONE',
      }),
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read' }))
    await waitFor(() =>
      expect(actions.setHabitDay).toHaveBeenCalledWith('h1', TODAY, true),
    )
    expect(toast.success).toHaveBeenCalledWith('Đã đánh dấu “Read”')
  })

  it('saves the check-in as today’s journal entry', async () => {
    renderOverview()
    fireEvent.click(screen.getByRole('radio', { name: 'Tốt' }))
    fireEvent.change(screen.getByLabelText('Một dòng về hôm nay'), {
      target: { value: 'Shipped the planner' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Check-in' }))
    await waitFor(() =>
      expect(actions.createEntry).toHaveBeenCalledWith({
        mood: 'GREAT',
        body: 'Shipped the planner',
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Đã lưu check-in hôm nay')
  })
})
