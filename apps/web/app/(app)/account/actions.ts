'use server'

// Writes of the signed-in user's own account. Callers refresh the router (the user is server data).
import type { Me } from '@repo/types'

import { run } from '@/lib/action-result'
import { apiFetch } from '@/lib/api'

/** Name (`''` removes it) and / or username; a taken username comes back as an error. */
export async function updateProfile(input: {
  name?: string
  username?: string
}) {
  return run(() =>
    apiFetch<Me>('/auth/me', { method: 'PATCH', body: JSON.stringify(input) }),
  )
}

/** Uses a key from `uploadAvatar` as the profile photo; the old one is deleted. */
export async function setAvatar(key: string) {
  return run(() =>
    apiFetch<Me>('/auth/me/avatar', {
      method: 'PUT',
      body: JSON.stringify({ key }),
    }),
  )
}

export async function removeAvatar() {
  return run(() => apiFetch<Me>('/auth/me/avatar', { method: 'DELETE' }))
}

/** Signs out every other device of the account. */
export async function changePassword(input: {
  currentPassword: string
  newPassword: string
}) {
  return run(() =>
    apiFetch<void>('/auth/password', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}
