import { useId } from 'react'

import Link from 'next/link'

import type { PulsoIcon } from 'pulsoicon-react'

import { Progress } from '@repo/ui/components/progress'
import { cn } from '@repo/ui/lib/utils'
import { type DailyCount, formatDate } from '@repo/utils'

/*
 * Building blocks of an area's overview page (Studio, Lingo, Lingo Teach), so every
 * dashboard reads the same: DashboardHeader → StatGrid of StatCards → DashboardGrid of
 * Panels (ActivityChart, ProgressRow lists, EmptyState). ADR 0037.
 */

const cardClass = 'rounded-xl border bg-card shadow-xs'

/** Title and one line on what the area is for; `children` go on the right (a picker, a button). */
export function DashboardHeader({
  title,
  description,
  children,
}: {
  title: string
  description: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          {title}
        </h1>
        <p className="text-pretty text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  )
}

/** The row of key numbers: four across on wide screens. */
export function StatGrid({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-label={label}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {children}
    </section>
  )
}

/**
 * One key number. With `href` the whole card is a link; otherwise `children` (a button, a
 * form) go at its foot.
 */
export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  href,
  children,
}: {
  icon: PulsoIcon
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  href?: string
  children?: React.ReactNode
}) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon aria-hidden="true" className="size-4" />
        {label}
      </span>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-3xl font-medium tracking-tight tabular-nums">
          {value}
        </span>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
      </span>
      {children && <div className="mt-auto flex flex-col">{children}</div>}
    </>
  )
  const className = cn(cardClass, 'flex flex-col gap-3 p-5')
  return href ? (
    <Link
      href={href}
      className={cn(
        className,
        `transition-colors outline-none hover:border-foreground/20
          focus-visible:border-ring focus-visible:ring-3
          focus-visible:ring-ring/50`,
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Panels two across on wide screens; a panel with `wide` takes the whole row. */
export function DashboardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-6 lg:grid-cols-2">{children}</div>
}

/** A titled card of the dashboard, with an optional "see all" link. */
export function Panel({
  title,
  action,
  wide,
  children,
}: {
  title: string
  action?: { href: string; label: string }
  wide?: boolean
  children: React.ReactNode
}) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className={cn(
        cardClass,
        'flex min-w-0 flex-col gap-4 p-5',
        wide && 'lg:col-span-2',
      )}
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        {action && (
          <Link
            href={action.href}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {action.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** What a panel shows before there is data. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="rounded-lg border border-dashed p-4 text-sm
        text-muted-foreground"
    >
      {children}
    </p>
  )
}

/** A labelled bar from 0 to 1, optionally a link. */
export function ProgressRow({
  label,
  value,
  detail,
  href,
}: {
  label: React.ReactNode
  /** 0..1 */
  value: number
  detail: React.ReactNode
  href?: string
}) {
  const percent = Math.round(Math.min(Math.max(value, 0), 1) * 100)
  const body = (
    <>
      <span className="flex justify-between gap-3 text-sm">
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">
          {detail}
        </span>
      </span>
      <Progress
        value={percent}
        aria-label={`${typeof label === 'string' ? label : 'Tiến độ'}: ${percent}%`}
      />
    </>
  )
  return href ? (
    <Link
      href={href}
      className="-mx-2 flex flex-col gap-1.5 rounded-lg px-2 py-1.5
        transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3
        focus-visible:ring-ring/50"
    >
      {body}
    </Link>
  ) : (
    <div className="flex flex-col gap-1.5">{body}</div>
  )
}

/** Bars of a count per day (`dailyCounts` of the api, today last), with the period's total. */
export function ActivityChart({
  data,
  unit,
}: {
  data: DailyCount[]
  /** What is counted, e.g. "bài" */
  unit: string
}) {
  const total = data.reduce((n, d) => n + d.count, 0)
  const max = Math.max(1, ...data.map((d) => d.count))
  const today = data.at(-1)?.count ?? 0
  const day = (date: string) => formatDate(`${date}T12:00:00Z`, 'dd/MM')
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline gap-2">
        <span className="text-2xl font-medium tabular-nums">{total}</span>
        <span className="text-sm text-muted-foreground">
          {unit} trong {data.length} ngày · hôm nay {today}
        </span>
      </p>
      <ol aria-label={`${unit} mỗi ngày`} className="flex h-28 items-end gap-1">
        {data.map((d) => (
          <li
            key={d.date}
            title={`${day(d.date)}: ${d.count} ${unit}`}
            className="flex h-full flex-1 items-end"
          >
            <span className="sr-only">
              {day(d.date)}: {d.count} {unit}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'w-full rounded-sm',
                d.count ? 'bg-primary' : 'bg-muted',
              )}
              style={{ height: `${d.count ? (d.count / max) * 100 : 4}%` }}
            />
          </li>
        ))}
      </ol>
      {data.length > 0 && (
        <div
          aria-hidden="true"
          className="flex justify-between text-xs text-muted-foreground"
        >
          <span>{day(data[0]!.date)}</span>
          <span>Hôm nay</span>
        </div>
      )}
    </div>
  )
}
