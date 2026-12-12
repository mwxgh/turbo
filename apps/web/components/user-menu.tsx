'use client'

import Link from 'next/link'

import { LogOut, ShieldCheck, UserCog } from 'pulsoicon-react'

import type { Me, User } from '@repo/types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/ui/components/dropdown-menu'

import { TODAY_SHOWN_KEY } from '@/components/today-toasts'
import { UserAvatar } from '@/components/user-avatar'
import { apiFetch } from '@/lib/api'

/** Revoke the session, then a full load of /login (drops the signed-in caches and socket). */
export function signOut() {
  // The next sign-in shows today's reminders again
  sessionStorage.removeItem(TODAY_SHOWN_KEY)
  void apiFetch('/auth/logout', { method: 'POST' })
    .catch(() => undefined)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full load drops the signed-in caches and socket
    .finally(() => window.location.assign('/login'))
}

/** The name shown for a user. */
export const displayName = (user: User) =>
  user.name ?? user.username ?? user.email ?? 'Tài khoản'

/** The top bar's avatar: admin area (admins), account settings, sign-out. */
export function UserMenu({ user }: { user: Me }) {
  const name = displayName(user)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Tài khoản: ${name}`}
        className="flex rounded-lg outline-none focus-visible:ring-3
          focus-visible:ring-ring/50"
      >
        <UserAvatar user={user} className="size-8" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate">
            {user.email ?? user.username ?? name}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {user.role === 'ADMIN' && (
          <DropdownMenuItem render={<Link href="/admin" />}>
            <ShieldCheck aria-hidden="true" />
            Quản trị
          </DropdownMenuItem>
        )}
        <DropdownMenuItem render={<Link href="/account" />}>
          <UserCog aria-hidden="true" />
          Cài đặt tài khoản
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut}>
          <LogOut aria-hidden="true" />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
