'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { Bell, LogOut, Moon, ShieldCheck, Sun, UserCog } from 'pulsoicon-react'

import type { Me, User } from '@repo/types'
import { Dialog, DialogContent, DialogTitle } from '@repo/ui/components/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/ui/components/dropdown-menu'
import { useTheme } from '@repo/ui/components/theme'

import { NotificationPanel, UnreadBadge } from '@/components/notification-bell'
import { TODAY_SHOWN_KEY } from '@/components/today-toasts'
import { UserAvatar } from '@/components/user-avatar'
import { apiFetch } from '@/lib/api'
import { unreadCountQueryOptions } from '@/lib/queries/notifications'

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

/**
 * The top bar's avatar: admin area (admins), account settings, sign-out. Below `md` the bell
 * and the theme switch leave the bar, so they are here too: notifications open in a dialog.
 */
export function UserMenu({ user }: { user: Me }) {
  const name = displayName(user)
  const unread = useQuery(unreadCountQueryOptions()).data?.count ?? 0
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Tài khoản: ${name}`}
          className="relative flex rounded-lg outline-none focus-visible:ring-3
            focus-visible:ring-ring/50"
        >
          <UserAvatar user={user} className="size-8" />
          <UnreadBadge
            count={unread}
            className="absolute -top-1 -right-1 md:hidden"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="truncate">
              {user.email ?? user.username ?? name}
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup className="md:hidden">
            <DropdownMenuItem onClick={() => setNotificationsOpen(true)}>
              <Bell aria-hidden="true" />
              Thông báo
              <UnreadBadge count={unread} className="ml-auto" />
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme(dark ? 'light' : 'dark')}>
              {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
              {dark ? 'Giao diện sáng' : 'Giao diện tối'}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </DropdownMenuGroup>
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
      <Dialog open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <DialogContent className="gap-0 p-0" showCloseButton={false}>
          <DialogTitle className="sr-only">Thông báo</DialogTitle>
          <NotificationPanel onClose={() => setNotificationsOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  )
}
