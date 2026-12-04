'use client'

import { useState } from 'react'

import type { User } from '@repo/types'
import { Button } from '@repo/ui/components/button'

import { apiFetch } from '@/lib/api'

/** Revoke the session, then a full load of /login (drops the signed-in caches and socket). */
export function signOut() {
  void apiFetch('/auth/logout', { method: 'POST' })
    .catch(() => undefined)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full load drops the signed-in caches and socket
    .finally(() => window.location.assign('/login'))
}

/** The name shown for a user. */
export const displayName = (user: User) =>
  user.name ?? user.username ?? user.email ?? 'Tài khoản'

/** Who is signed in, and sign-out. */
export function UserMenu({ user }: { user: User }) {
  const [pending, setPending] = useState(false)
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      <span className="hidden truncate text-muted-foreground sm:inline">
        {displayName(user)}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() => {
          setPending(true)
          signOut()
        }}
      >
        Sign out
      </Button>
    </div>
  )
}
