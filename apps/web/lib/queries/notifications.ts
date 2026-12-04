import { queryOptions } from '@tanstack/react-query'

import type { Notification } from '@repo/types'
import type { Paginated } from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** GET /api/notifications row: the user's own, so without `userId` / `dedupeKey`. */
export type AppNotification = Omit<
  Notification,
  'userId' | 'user' | 'dedupeKey'
>

/** Newest notifications the bell shows. */
export const BELL_PAGE_SIZE = 20

export const notificationKeys = {
  all: ['notifications'] as const,
  list: () => [...notificationKeys.all, 'list'] as const,
  unread: () => [...notificationKeys.all, 'unread'] as const,
}

const get = <T>(path: string) => apiFetch<T>(path, { cache: 'no-store' })

export const notificationsQueryOptions = () =>
  queryOptions({
    queryKey: notificationKeys.list(),
    queryFn: () =>
      get<Paginated<AppNotification>>(
        `/notifications?page=1&pageSize=${BELL_PAGE_SIZE}`,
      ),
  })

export const unreadCountQueryOptions = () =>
  queryOptions({
    queryKey: notificationKeys.unread(),
    queryFn: () => get<{ count: number }>('/notifications/unread-count'),
  })
