import { fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { PlannerTask } from '@repo/types'

import {
  type PlannerDashboard,
  plannerDashboardQueryOptions,
  plannerTasksQueryOptions,
} from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { TodayView } from './today-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  updateTask: vi.fn(),
  rollOverTasks: vi.fn(),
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
    position: 1,
    repeat: null,
    ...patch,
  }) as PlannerTask

const todayTasks = [
  task('Write report', { status: 'DONE' }),
  task('Call the bank', { startMinute: 600, repeat: 'WEEKLY' }),
  task('Someday idea', { date: null }),
]

const dashboard: PlannerDashboard = {
  today: TODAY,
  stats: {
    tasksToday: { done: 1, total: 2 },
    overdue: 1,
    habitsToday: { done: 0, total: 1 },
    streak: { current: 4, best: 9 },
  },
  activity: [{ date: TODAY, count: 1 }],
  week: [],
  tasks: todayTasks.slice(0, 2),
  overdue: [task('Old bill', { date: '2026-12-01T00:00:00.000Z' })],
  upcoming: [],
  habits: [
    { id: 'h1', name: 'Read', color: 'emerald', doneToday: false, streak: 2 },
  ],
  checkin: null,
  agenda: [
    {
      app: 'planner',
      key: 'planner:tasks',
      title: '1 việc hôm nay',
      short: '1 việc',
      href: '/planner',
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

function renderToday() {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerDashboardQueryOptions().queryKey, dashboard)
  queryClient.setQueryData(
    plannerTasksQueryOptions({ from: TODAY, to: TODAY }).queryKey,
    todayTasks,
  )
  apiFetch.mockImplementation((path: string) =>
    Promise.resolve(path.includes('dashboard') ? dashboard : todayTasks),
  )
  return renderWithQuery(<TodayView />, queryClient)
}

describe('TodayView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    for (const action of Object.values(actions)) action.mockResolvedValue({})
  })

  it('shows today’s plan, the inbox, what is overdue and the other apps', () => {
    renderToday()
    expect(screen.getByText('/ 2 đã xong')).toBeVisible()
    expect(screen.getByText('ngày · dài nhất 9')).toBeVisible()
    expect(screen.getByRole('checkbox', { name: 'Write report' })).toBeChecked()
    expect(screen.getByLabelText('Hằng tuần')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Hộp thư · 1' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Old bill')).toBeVisible()
    // Other apps' day; the planner's own line is already the plan above
    expect(
      screen.getByRole('link', { name: /32 thẻ từ vựng cần ôn\s*8\/40/ }),
    ).toHaveAttribute('href', '/lingo/review')
    expect(screen.queryByText('1 việc hôm nay')).toBeNull()
    // In the plan and on today's timeline
    expect(screen.getAllByText('10:00 – 11:00')).toHaveLength(2)
  })

  it('ticks a task and a habit of today', async () => {
    renderToday()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Call the bank' }))
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Call the bank', {
        status: 'DONE',
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Xong. Lần tới: hằng tuần')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read' }))
    await waitFor(() =>
      expect(actions.setHabitDay).toHaveBeenCalledWith('h1', TODAY, true),
    )
  })

  it('brings the inbox and overdue tasks to today', async () => {
    renderToday()
    fireEvent.click(
      screen.getByRole('button', { name: 'Làm “Someday idea” hôm nay' }),
    )
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Someday idea', {
        date: TODAY,
      }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Chuyển “Old bill” sang hôm nay' }),
    )
    await waitFor(() =>
      expect(actions.updateTask).toHaveBeenCalledWith('Old bill', {
        date: TODAY,
      }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Dời hết sang hôm nay' }),
    )
    await waitFor(() => expect(actions.rollOverTasks).toHaveBeenCalled())
  })

  it('closes the day as today’s journal entry', async () => {
    renderToday()
    fireEvent.click(screen.getByRole('radio', { name: 'Tốt' }))
    fireEvent.change(screen.getByLabelText('Một dòng về hôm nay'), {
      target: { value: 'Shipped the planner' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tổng kết' }))
    await waitFor(() =>
      expect(actions.createEntry).toHaveBeenCalledWith({
        mood: 'GREAT',
        body: 'Shipped the planner',
      }),
    )
    expect(toast.success).toHaveBeenCalledWith('Đã lưu tổng kết hôm nay')
  })
})
