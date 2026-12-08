'use client'

import Link from 'next/link'

import { Check } from 'pulsoicon-react'

import { cn } from '@repo/ui/lib/utils'

import { APPS } from '@/lib/apps'
import type { AgendaItem } from '@/lib/queries/planner'

/** Today's things to do across the apps (ADR 0039): the app's icon, the line, its count. */
export function AgendaList({ items }: { items: AgendaItem[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const app = APPS.find((a) => a.id === item.app)
        const Icon = app?.icon
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5
                text-sm transition-colors outline-none hover:bg-muted/50
                focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {Icon && (
                <span
                  aria-hidden="true"
                  className={cn(
                    `flex size-7 shrink-0 items-center justify-center
                    rounded-md`,
                    app.tone,
                  )}
                >
                  <Icon className="size-4" />
                </span>
              )}
              <span
                className={cn(
                  'min-w-0 flex-1 truncate',
                  item.done && 'text-muted-foreground line-through',
                )}
              >
                {item.title}
              </span>
              {item.progress && (
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {item.progress.done}/{item.progress.total}
                </span>
              )}
              {item.done && (
                <Check
                  aria-label="Đã xong"
                  className="size-4 shrink-0 text-emerald-600
                    dark:text-emerald-400"
                />
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
