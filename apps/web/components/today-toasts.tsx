'use client'

import { useEffect } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'

import { toast } from '@repo/ui/components/sonner'
import { cn } from '@repo/ui/lib/utils'

import { APPS } from '@/lib/apps'
import { plannerAgendaQueryOptions } from '@/lib/queries/planner'

/** Set once the reminders were shown in this tab; `signOut` clears it, so the next sign-in shows them again. */
export const TODAY_SHOWN_KEY = 'today-toasts-shown'
const DISMISSED_KEY = 'today-toasts-dismissed'
/** Let the page settle after sign-in before reminding */
export const TODAY_DELAY_MS = 10_000
/** A reminder, not a notice: long enough to read and decide */
const TODAY_DURATION_MS = 15_000

const today = () => format(new Date(), 'yyyy-MM-dd')

/**
 * Agenda keys closed with × today. Keys are per app and day (`planner:tasks`), so a dismissal
 * lasts the day: tomorrow's reminder of the same kind shows again.
 */
function dismissedToday(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '{}') as {
      day?: string
      keys?: string[]
    }
    return saved.day === today() ? (saved.keys ?? []) : []
  } catch {
    return []
  }
}

const rememberDismissed = (key: string) =>
  localStorage.setItem(
    DISMISSED_KEY,
    JSON.stringify({ day: today(), keys: [...dismissedToday(), key] }),
  )

/**
 * 10 s after sign-in: one toast per open thing to do today (ADR 0039), bottom right, for 15 s. × hides it for the rest
 * of the day; one that just times out comes back at the next sign-in; a click opens it.
 */
export function TodayToasts() {
  const { data: items } = useQuery(plannerAgendaQueryOptions())

  useEffect(() => {
    if (!items || sessionStorage.getItem(TODAY_SHOWN_KEY)) return
    const timer = setTimeout(() => {
      sessionStorage.setItem(TODAY_SHOWN_KEY, '1')
      const dismissed = dismissedToday()
      for (const item of items) {
        if (item.done || dismissed.includes(item.key)) continue
        const id = `today:${item.key}`
        const app = APPS.find((entry) => entry.id === item.app)
        const Icon = app?.icon
        let opened = false
        toast(
          <Link
            href={item.href}
            className="font-medium hover:underline"
            onClick={() => {
              opened = true
              toast.dismiss(id)
            }}
          >
            {item.title}
          </Link>,
          {
            id,
            position: 'bottom-right',
            duration: TODAY_DURATION_MS,
            closeButton: true,
            description: `Hôm nay · ${app?.name ?? item.app}`,
            icon: Icon && (
              <span
                className={cn(
                  'flex size-8 items-center justify-center rounded-lg',
                  app.tone,
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
              </span>
            ),
            classNames: {
              toast: 'gap-3!',
              icon: 'size-8! m-0!',
              description: 'text-muted-foreground! text-xs!',
            },
            // × or swipe (not the timer, not opening it): stop reminding today
            onDismiss: () => {
              if (!opened) rememberDismissed(item.key)
            },
          },
        )
      }
    }, TODAY_DELAY_MS)
    return () => clearTimeout(timer)
  }, [items])

  return null
}
