import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  type QueueJob,
  adminQueueJobsQueryOptions,
  adminQueuesQueryOptions,
} from '@/lib/queries/admin'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { QueuesView } from './queues-view'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch }))

const actions = vi.hoisted(() => ({
  retryJob: vi.fn(() => Promise.resolve({})),
  removeJob: vi.fn(() => Promise.resolve({})),
}))
vi.mock('@/lib/admin-actions', () => actions)

const job: QueueJob = {
  id: '7',
  name: 'notifications.broadcast',
  data: { title: 'Bảo trì' },
  attemptsMade: 3,
  failedReason: 'Redis down',
  createdAt: '2026-12-08T00:00:00.000Z',
  processedAt: '2026-12-08T00:00:01.000Z',
  finishedAt: '2026-12-08T00:00:02.000Z',
}

function renderView() {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(adminQueuesQueryOptions().queryKey, [
    {
      name: 'notifications',
      paused: false,
      counts: { waiting: 0, active: 0, delayed: 0, failed: 1, completed: 4 },
    },
  ])
  queryClient.setQueryData(
    adminQueueJobsQueryOptions('notifications', 'failed').queryKey,
    [job],
  )
  apiFetch.mockResolvedValue([])
  return renderWithQuery(<QueuesView />, queryClient)
}

describe('QueuesView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows failed jobs first with their reason, and retries one', async () => {
    renderView()
    expect(screen.getByRole('button', { name: /Lỗi\s*1/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByText('Redis down')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    await waitFor(() =>
      expect(actions.retryJob).toHaveBeenCalledWith('notifications', '7'),
    )
  })

  it('removes a job after confirming', async () => {
    renderView()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá job #7' }))
    const dialog = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xoá' }))
    await waitFor(() =>
      expect(actions.removeJob).toHaveBeenCalledWith('notifications', '7'),
    )
  })
})
