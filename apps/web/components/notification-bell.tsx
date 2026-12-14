'use client'

import { useEffect, useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'pulsoicon-react'

import type { NotificationPayload } from '@repo/socket-events'
import { Button } from '@repo/ui/components/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@repo/ui/components/popover'
import { toast } from '@repo/ui/components/sonner'
import { cn } from '@repo/ui/lib/utils'
import { fromNow } from '@repo/utils'

import { withToast } from '@/lib/action-toast'
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/notification-actions'
import {
  type AppNotification,
  notificationKeys,
  notificationsQueryOptions,
  unreadCountQueryOptions,
} from '@/lib/queries/notifications'
import { acquireSocket } from '@/lib/socket'

/** New notifications over the socket: count up, refresh the list, show a toast. */
function useLiveNotifications() {
  const queryClient = useQueryClient()
  const router = useRouter()
  useEffect(() => {
    const { socket, release } = acquireSocket()
    const onNew = (n: NotificationPayload) => {
      queryClient.setQueryData(
        notificationKeys.unread(),
        (old?: { count: number }) => ({ count: (old?.count ?? 0) + 1 }),
      )
      void queryClient.invalidateQueries({ queryKey: notificationKeys.list() })
      toast(n.title, {
        description: n.body || undefined,
        ...(n.href && {
          action: { label: 'Mở', onClick: () => router.push(n.href!) },
        }),
      })
    }
    socket.on('notification:new', onNew)
    return () => {
      socket.off('notification:new', onNew)
      release()
    }
  }, [queryClient, router])
}

function Item({
  notification: n,
  onOpen,
}: {
  notification: AppNotification
  onOpen: (n: AppNotification) => void
}) {
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          n.readAt ? 'bg-transparent' : 'bg-primary',
        )}
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn('text-sm', !n.readAt && 'font-medium')}>
          {n.title}
          {!n.readAt && <span className="sr-only"> (chưa đọc)</span>}
        </span>
        {n.body && (
          <span className="line-clamp-2 text-xs text-muted-foreground">
            {n.body}
          </span>
        )}
        <span className="text-xs text-muted-foreground">
          {fromNow(n.createdAt)}
        </span>
      </span>
    </>
  )
  const className = `flex w-full gap-2 rounded-md px-2 py-2 text-left
    transition-colors outline-none hover:bg-muted focus-visible:ring-3
    focus-visible:ring-ring/50`
  return n.href ? (
    <Link href={n.href} className={className} onClick={() => onOpen(n)}>
      {content}
    </Link>
  ) : (
    <button type="button" className={className} onClick={() => onOpen(n)}>
      {content}
    </button>
  )
}

/** Header with "mark all read" and the newest notifications; `onClose` after opening one. */
export function NotificationPanel({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const unread = useQuery(unreadCountQueryOptions()).data?.count ?? 0
  const list = useQuery(notificationsQueryOptions())

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: notificationKeys.all })

  async function openOne(n: AppNotification) {
    onClose()
    if (n.readAt) return
    // Reading is quiet; only a failure is worth a toast
    const res = await markNotificationRead(n.id).catch(() => ({
      errors: ['Could not reach the server'],
    }))
    if (res.errors)
      toast.error('Không đánh dấu được đã đọc', {
        description: res.errors.join(' · '),
      })
    await refresh()
  }

  async function readAll() {
    const res = await withToast(markAllNotificationsRead(), {
      success: 'Đã đánh dấu tất cả là đã đọc',
      error: 'Không đánh dấu được',
    })
    if (!res.errors) await refresh()
  }

  const items = list.data?.items ?? []
  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b p-3">
        <h2 className="font-medium">Thông báo</h2>
        <Button
          variant="ghost"
          size="sm"
          disabled={!unread}
          onClick={() => void readAll()}
        >
          Đánh dấu đã đọc
        </Button>
      </div>
      <div className="max-h-96 overflow-y-auto p-1">
        {list.isPending ? (
          <p role="status" className="p-3 text-sm text-muted-foreground">
            Đang tải…
          </p>
        ) : items.length ? (
          <ul className="flex flex-col">
            {items.map((n) => (
              <li key={n.id}>
                <Item notification={n} onOpen={(x) => void openOne(x)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            Chưa có thông báo nào.
          </p>
        )}
      </div>
    </>
  )
}

/** Unread badge on an icon button; `null` when nothing is unread. */
export function UnreadBadge({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  if (!count) return null
  return (
    <span
      aria-hidden="true"
      className={cn(
        `flex h-4 min-w-4 items-center justify-center rounded-full bg-primary
        px-1 text-[10px] font-medium text-primary-foreground tabular-nums`,
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

/**
 * The bell of the top bar: unread count, the newest notifications, live updates. Stays
 * mounted on phones too (hidden by the caller), so the live updates keep running.
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const unread = useQuery(unreadCountQueryOptions()).data?.count ?? 0
  useLiveNotifications()
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
          />
        }
      >
        <Bell aria-hidden="true" />
        <UnreadBadge count={unread} className="absolute -top-0.5 -right-0.5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <NotificationPanel onClose={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}
