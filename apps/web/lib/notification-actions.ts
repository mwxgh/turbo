'use server'

// Writes of notifications. Callers invalidate `notificationKeys.all`.
import { run } from '@/lib/action-result'
import { apiFetch } from '@/lib/api'

const post = <T>(path: string, body?: unknown) =>
  apiFetch<T>(path, {
    method: 'POST',
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })

export async function markNotificationRead(id: string) {
  return run(() => post<void>(`/notifications/${id}/read`))
}

export async function markAllNotificationsRead() {
  return run(() => post<{ updated: number }>('/notifications/read-all'))
}

/** Admin: one message to every user (queued; the worker sends it). */
export async function sendAnnouncement(input: {
  title: string
  body?: string
  href?: string
}) {
  return run(() =>
    post<{ queued: boolean; sent?: number }>(
      '/notifications/announcements',
      input,
    ),
  )
}
