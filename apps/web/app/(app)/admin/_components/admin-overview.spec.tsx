import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  type AdminDashboard,
  adminDashboardQueryOptions,
} from '@/lib/queries/admin'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { AdminOverview } from './admin-overview'

const counts = { waiting: 1, active: 0, delayed: 2, failed: 3, completed: 9 }

describe('AdminOverview', () => {
  it('shows accounts, failed jobs, services and the schedule', () => {
    const queryClient = createTestQueryClient()
    const dashboard: AdminDashboard = {
      users: {
        total: 12,
        admins: 2,
        disabled: 1,
        newThisWeek: 4,
        activeToday: 5,
      },
      signups: [{ date: '2026-12-08', count: 4 }],
      queues: [{ name: 'notifications', paused: false, counts }],
      services: [
        {
          service: 'api',
          up: true,
          instances: [
            {
              service: 'api',
              instance: 'h:1',
              startedAt: '2026-12-08T00:00:00.000Z',
              at: '2026-12-08T01:00:00.000Z',
            },
          ],
        },
        { service: 'worker', up: false, instances: [] },
      ],
      schedule: [
        {
          name: 'planner.reminders.morning',
          cron: '30 7 * * *',
          nextRunAt: '2026-12-09T00:30:00.000Z',
          lastRun: {
            at: '2026-12-08T00:30:00.000Z',
            ok: false,
            durationMs: 12,
            error: 'boom',
          },
        },
      ],
    }
    queryClient.setQueryData(adminDashboardQueryOptions().queryKey, dashboard)
    renderWithQuery(<AdminOverview />, queryClient)

    expect(
      screen.getByRole('link', { name: /Tài khoản\s*12/ }),
    ).toHaveAttribute('href', '/admin/users')
    expect(screen.getByRole('link', { name: /Job lỗi\s*3/ })).toBeVisible()
    expect(screen.getByText('3 đang chờ')).toBeVisible()
    expect(screen.getByText('Không thấy')).toBeVisible()
    expect(screen.getByText('planner.reminders.morning')).toBeVisible()
    expect(screen.getByText('boom')).toBeVisible()
  })
})
