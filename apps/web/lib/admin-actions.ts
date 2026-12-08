'use server'

// Writes of the admin area. Callers invalidate `adminKeys.all`.
import type { Role } from '@repo/types'

import { run } from '@/lib/action-result'
import { apiFetch } from '@/lib/api'

const send = <T>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`/admin${path}`, {
    method,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })

export async function setUserRole(id: string, role: Role) {
  return run(() => send<void>('PATCH', `/users/${id}/role`, { role }))
}

/** Locks sign-in and ends every session of the user at once. */
export async function disableUser(id: string) {
  return run(() => send<{ revoked: number }>('POST', `/users/${id}/disable`))
}

export async function enableUser(id: string) {
  return run(() => send<void>('POST', `/users/${id}/enable`))
}

/** Signs the user out on every device. */
export async function revokeUserSessions(id: string) {
  return run(() =>
    send<{ revoked: number }>('POST', `/users/${id}/sessions/revoke`),
  )
}

export async function retryJob(queue: string, id: string) {
  return run(() =>
    send<void>(
      'POST',
      `/queues/${encodeURIComponent(queue)}/jobs/${encodeURIComponent(id)}/retry`,
    ),
  )
}

export async function removeJob(queue: string, id: string) {
  return run(() =>
    send<void>(
      'DELETE',
      `/queues/${encodeURIComponent(queue)}/jobs/${encodeURIComponent(id)}`,
    ),
  )
}
