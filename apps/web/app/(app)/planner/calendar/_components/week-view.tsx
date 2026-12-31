'use client'

import { Plus } from 'pulsoicon-react'

import type { PlannerTask } from '@repo/types'
import { cn } from '@repo/ui/lib/utils'

import { byTime, parseDay, taskDay, weekDays } from '@/lib/planner'

import { useTaskDrop } from './drag'
import { TaskChip } from './month-view'
import type { MonthViewProps } from './month-view'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Week (Monday first): one column per day with every task of the day; drop to reschedule. */
export function WeekView({ day, tasks, ...props }: MonthViewProps) {
  const byDay = new Map<string, PlannerTask[]>()
  for (const task of tasks) {
    const key = taskDay(task)
    if (key) byDay.set(key, [...(byDay.get(key) ?? []), task])
  }
  return (
    <div
      className="grid grid-cols-1 overflow-hidden rounded-2xl border bg-card
        shadow-xs sm:grid-cols-7"
    >
      {weekDays(day).map((key, i) => (
        <WeekColumn
          key={key}
          dayKey={key}
          label={WEEKDAYS[i]!}
          tasks={(byDay.get(key) ?? []).sort(byTime)}
          {...props}
        />
      ))}
    </div>
  )
}

function WeekColumn({
  dayKey,
  label,
  today,
  tasks,
  onOpenDay,
  onCreate,
  onOpen,
  onMoveToDay,
}: Omit<MonthViewProps, 'day'> & { dayKey: string; label: string }) {
  const { over, dropProps } = useTaskDrop((id) => onMoveToDay(id, dayKey))
  const isToday = dayKey === today
  const weekend = parseDay(dayKey).getDay() % 6 === 0
  return (
    <section
      {...dropProps}
      aria-label={`Ngày ${dayKey}`}
      onDoubleClick={(event) => {
        if (event.target === event.currentTarget) onCreate(dayKey)
      }}
      className={cn(
        `group/col flex min-h-40 flex-col gap-2 border-b p-2 transition-colors
        sm:min-h-96 sm:border-r sm:border-b-0 sm:last:border-r-0`,
        weekend && 'bg-muted/15',
        over && 'bg-primary/5 ring-2 ring-primary/40 ring-inset',
      )}
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onOpenDay(dayKey)}
          aria-label={`Xem ngày ${dayKey}`}
          className={cn(
            `flex items-center gap-1.5 rounded-full px-2 py-1 text-xs
            font-medium transition-colors hover:bg-muted`,
            isToday && 'bg-primary text-primary-foreground hover:bg-primary/85',
          )}
        >
          <span>{label}</span>
          <span className="tabular-nums">{Number(dayKey.slice(8))}</span>
        </button>
        <button
          type="button"
          onClick={() => onCreate(dayKey)}
          aria-label={`Thêm việc ngày ${dayKey}`}
          className="flex size-6 items-center justify-center rounded-md
            text-muted-foreground transition-opacity hover:bg-muted
            focus-visible:opacity-100 sm:opacity-0
            sm:group-hover/col:opacity-100"
        >
          <Plus className="size-3.5" />
        </button>
      </div>
      <ul className="flex flex-col gap-1">
        {tasks.map((task) => (
          <li key={task.id}>
            <TaskChip task={task} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  )
}
