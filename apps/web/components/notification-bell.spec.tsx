import { act, screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { NotificationPayload } from '@repo/socket-events'

import {
  notificationsQueryOptions,
  unreadCountQueryOptions,
} from '@/lib/queries/notifications'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { NotificationBell } from './notification-bell'

const { handlers, release, markNotificationRead, toast } = vi.hoisted(() => ({
  handlers: new Map<string, (n: unknown) => void>(),
  release: vi.fn(),
  markNotificationRead: vi.fn(() => Promise.resolve({})),
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}))
vi.mock('@/lib/socket', () => ({
  acquireSocket: () => ({
    socket: {
      on: (event: string, fn: (n: unknown) => void) => handlers.set(event, fn),
      off: (event: string) => handlers.delete(event),
    },
    release,
  }),
}))
vi.mock('@/lib/notification-actions', () => ({
  markNotificationRead,
  markAllNotificationsRead: vi.fn(() => Promise.resolve({})),
}))
vi.mock('@repo/ui/components/sonner', () => ({ toast }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const note = (id: string, readAt: string | null = null) => ({
  id,
  kind: 'ANNOUNCEMENT' as const,
  title: `Tin ${id}`,
  body: '',
  href: id === 'a' ? '/lingo' : null,
  readAt,
  createdAt: new Date().toISOString(),
})

function renderBell(unread: number) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(unreadCountQueryOptions().queryKey, {
    count: unread,
  })
  queryClient.setQueryData(notificationsQueryOptions().queryKey, {
    items: [note('a'), note('b', new Date().toISOString())],
    total: 2,
    totalPages: 1,
    page: 1,
    pageSize: 20,
  })
  return renderWithQuery(<NotificationBell />, queryClient)
}

describe('NotificationBell', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the unread count and the newest notifications, and marks one read on open', async () => {
    renderBell(1)
    const bell = screen.getByRole('button', { name: 'Thông báo, 1 chưa đọc' })
    await userEvent.click(bell)
    const unread = await screen.findByRole('link', { name: /Tin a/ })
    expect(unread).toHaveAttribute('href', '/lingo')
    expect(within(unread).getByText('(chưa đọc)')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tin b/ })).toBeVisible()

    await userEvent.click(unread)
    expect(markNotificationRead).toHaveBeenCalledWith('a')
  })

  it('counts up and toasts a notification that arrives live', async () => {
    const { unmount } = renderBell(0)
    expect(screen.getByRole('button', { name: 'Thông báo' })).toBeVisible()
    const live: NotificationPayload = { ...note('c'), title: 'Đề mới' }
    act(() => handlers.get('notification:new')!(live))
    expect(
      await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }),
    ).toBeVisible()
    expect(toast).toHaveBeenCalledWith('Đề mới', expect.any(Object))

    unmount()
    expect(release).toHaveBeenCalled()
  })
})
