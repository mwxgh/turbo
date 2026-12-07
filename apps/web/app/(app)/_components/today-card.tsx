'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'

import { AgendaList } from '@/components/agenda-list'
import { plannerAgendaQueryOptions } from '@/lib/queries/planner'

/** The launcher's "Today": what every app has for today, from the planner (ADR 0039). */
export function TodayCard() {
  const { data: items } = useQuery(plannerAgendaQueryOptions())
  if (!items) return null
  const open = items.filter((item) => !item.done).length

  return (
    <section
      aria-labelledby="today-heading"
      className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="today-heading" className="font-medium">
          Today
          {items.length > 0 && (
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {open ? `${open} left` : 'all done'}
            </span>
          )}
        </h2>
        <Link
          href="/planner"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Open Planner
        </Link>
      </div>
      {items.length ? (
        <AgendaList items={items} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Nothing due today. Plan your day in Planner.
        </p>
      )}
    </section>
  )
}
