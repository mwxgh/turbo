'use client'

import { useEffect, useState } from 'react'

import Link from 'next/link'

import { useForm } from '@tanstack/react-form'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  Check,
  Flame,
  ListTodo,
  Pin,
  Repeat,
  TriangleAlert,
} from 'pulsoicon-react'

import type { PlannerJournalEntry } from '@repo/types'
import { Button } from '@repo/ui/components/button'
import { Textarea } from '@repo/ui/components/textarea'
import { cn } from '@repo/ui/lib/utils'
import { formatDate } from '@repo/utils'

import {
  MOOD_ICONS,
  MOOD_TONES,
  Segmented,
  SubmitError,
} from '@/app/(app)/planner/_components/form-parts'
import { createEntry, updateEntry } from '@/app/(app)/planner/actions'
import {
  useHabitDay,
  useMoveTask,
  usePlannerWrite,
} from '@/app/(app)/planner/use-planner-mutations'
import { AgendaList } from '@/components/agenda-list'
import {
  ActivityChart,
  DashboardGrid,
  DashboardHeader,
  EmptyState,
  Panel,
  StatCard,
  StatGrid,
} from '@/components/dashboard'
import {
  MOODS,
  colorOf,
  greeting,
  moodLabel,
  shortWeekday,
  timeLabel,
} from '@/lib/planner'
import { plannerDashboardQueryOptions } from '@/lib/queries/planner'

import { QuickAddPanel } from './quick-add-panel'
import { TemplatesPanel } from './templates-panel'

const dayHref = (date: string) => `/planner/tasks?view=day&date=${date}`

/** Planner dashboard: today's numbers, check-in, tasks, week, habits, activity and pinned notes. */
export function OverviewView() {
  const { data: dash } = useQuery(plannerDashboardQueryOptions())
  const move = useMoveTask()
  const habitDay = useHabitDay()
  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Planner. Thử tải lại trang.
      </p>
    )
  const { stats } = dash
  const others = dash.agenda.filter((item) => item.app !== 'planner')
  const todayLabel = formatDate(`${dash.today}T12:00:00Z`, "EEEE, d 'tháng' M")

  return (
    <>
      <DashboardHeader
        title={greeting()}
        description={`${todayLabel}: ${stats.tasksToday.total} việc, ${stats.habitsToday.total} thói quen.`}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={dayHref(dash.today)} />}
        >
          <CalendarDays aria-hidden="true" />
          Lịch hôm nay
        </Button>
      </DashboardHeader>

      <StatGrid label="Hôm nay">
        <StatCard
          icon={ListTodo}
          label="Việc hôm nay"
          value={stats.tasksToday.done}
          hint={`/ ${stats.tasksToday.total} đã xong`}
          href={dayHref(dash.today)}
        />
        <StatCard
          icon={TriangleAlert}
          label="Quá hạn"
          value={stats.overdue}
          hint="việc chưa xong"
          href="/planner/tasks?view=board"
        />
        <StatCard
          icon={Repeat}
          label="Thói quen hôm nay"
          value={stats.habitsToday.done}
          hint={`/ ${stats.habitsToday.total}`}
          href="/planner/habits"
        />
        <StatCard
          icon={Flame}
          label="Chuỗi ngày"
          value={stats.streak.current}
          hint={`ngày · dài nhất ${stats.streak.best}`}
        />
      </StatGrid>

      <DashboardGrid>
        <Panel title="Hôm nay bạn muốn làm gì?" wide>
          <QuickAddPanel />
        </Panel>

        <CheckinPanel entry={dash.checkin} />

        <Panel title="Ở các app khác">
          {others.length ? (
            <AgendaList items={others} />
          ) : (
            <EmptyState>
              Hôm nay không có gì cần làm ở Lingo hay Studio.
            </EmptyState>
          )}
        </Panel>

        <Panel
          title="Việc hôm nay"
          action={{ href: dayHref(dash.today), label: 'Mở lịch' }}
        >
          {dash.tasks.length ? (
            <ul className="flex flex-col gap-1">
              {dash.tasks.map((task) => {
                const done = task.status === 'DONE'
                return (
                  <li key={task.id} className="flex items-center gap-3 text-sm">
                    <CheckButton
                      checked={done}
                      label={task.title}
                      onClick={() =>
                        move.mutate({
                          id: task.id,
                          patch: { status: done ? 'TODO' : 'DONE' },
                          message: done ? 'Đã mở lại việc' : 'Đã xong việc',
                        })
                      }
                    />
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        colorOf(task).dot,
                      )}
                    />
                    <span
                      className={cn(
                        'min-w-0 flex-1 truncate',
                        done && 'text-muted-foreground line-through',
                      )}
                    >
                      {task.title}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {timeLabel(task)}
                    </span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <EmptyState>
              Hôm nay chưa có việc nào. Thêm việc ở trang Lịch & Kanban.
            </EmptyState>
          )}
        </Panel>

        <Panel title="Tuần này" wide>
          <ol className="grid grid-cols-7 gap-2">
            {dash.week.map((day) => {
              const Mood = day.mood && MOOD_ICONS[day.mood]
              return (
                <li key={day.date}>
                  <Link
                    href={dayHref(day.date)}
                    aria-current={day.date === dash.today ? 'date' : undefined}
                    className={cn(
                      `flex flex-col items-center gap-1 rounded-lg border p-2
                      text-sm transition-colors outline-none hover:bg-muted/50
                      focus-visible:ring-3 focus-visible:ring-ring/50`,
                      day.date === dash.today && 'border-primary',
                    )}
                  >
                    <span className="text-xs text-muted-foreground">
                      {shortWeekday(day.date)}
                    </span>
                    <span className="font-medium tabular-nums">
                      {day.done}/{day.total}
                    </span>
                    <span className="flex h-4 items-center gap-1">
                      {day.active && (
                        <Flame
                          aria-label="Có hoạt động"
                          className="size-3.5 text-primary"
                        />
                      )}
                      {Mood && (
                        <Mood
                          aria-label={moodLabel(day.mood!)}
                          className="size-3.5 text-muted-foreground"
                        />
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </Panel>

        <Panel
          title="Thói quen hôm nay"
          action={{ href: '/planner/habits', label: 'Tất cả thói quen' }}
        >
          {dash.habits.length ? (
            <ul className="flex flex-col gap-1">
              {dash.habits.map((habit) => (
                <li key={habit.id} className="flex items-center gap-3 text-sm">
                  <CheckButton
                    checked={habit.doneToday}
                    label={habit.name}
                    onClick={() =>
                      void habitDay(habit, dash.today, !habit.doneToday)
                    }
                  />
                  <span
                    className={cn(
                      'size-2 shrink-0 rounded-full',
                      colorOf(habit).dot,
                    )}
                  />
                  <span className="min-w-0 flex-1 truncate">{habit.name}</span>
                  <span className="shrink-0 text-muted-foreground">
                    {habit.streak} ngày liền
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              Chưa có thói quen nào. Thêm một việc nhỏ bạn muốn làm mỗi ngày.
            </EmptyState>
          )}
        </Panel>

        <Panel title="Sắp tới">
          {dash.upcoming.length ? (
            <ul className="-mx-2 flex flex-col">
              {dash.upcoming.map((task) => (
                <li key={task.id}>
                  <Link
                    href={dayHref(task.date!.slice(0, 10))}
                    className="flex items-center gap-3 rounded-lg px-2 py-1.5
                      text-sm transition-colors outline-none hover:bg-muted/50
                      focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        colorOf(task).dot,
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {task.title}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {shortWeekday(task.date!.slice(0, 10))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>Không có việc nào trong 7 ngày tới.</EmptyState>
          )}
        </Panel>

        <Panel title="Việc xong mỗi ngày">
          <ActivityChart data={dash.activity} unit="việc" />
        </Panel>

        <Panel title="Bắt đầu từ mẫu" wide>
          <TemplatesPanel />
        </Panel>

        <Panel
          title="Ghi chú đã ghim"
          action={{ href: '/planner/notes', label: 'Tất cả ghi chú' }}
        >
          {dash.pinnedNotes.length ? (
            <ul className="flex flex-col gap-3">
              {dash.pinnedNotes.map((note) => (
                <li key={note.id} className="flex gap-2 text-sm">
                  <Pin
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {note.title || 'Không có tiêu đề'}
                    </span>
                    <span className="line-clamp-2 text-muted-foreground">
                      {note.body}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              Ghim một ghi chú (mục tiêu, lý do, danh sách) để luôn thấy nó ở
              đây.
            </EmptyState>
          )}
        </Panel>
      </DashboardGrid>
    </>
  )
}

/**
 * "Hôm nay thế nào?" until today has a check-in: once saved it fades and folds away (and is
 * not rendered at all when the page loads with a check-in already there).
 */
function CheckinPanel({ entry }: { entry: PlannerJournalEntry | null }) {
  const saved = entry !== null
  // The check-in that has been folded away; removed from the grid so the next panel moves up
  const [goneId, setGoneId] = useState(entry?.id ?? null)
  const id = entry?.id ?? null
  useEffect(() => {
    if (id === null) return
    const timer = setTimeout(() => setGoneId(id), 450)
    return () => clearTimeout(timer)
  }, [id])
  if (saved && goneId === id) return null

  return (
    <div
      aria-hidden={saved || undefined}
      className={cn(
        `grid min-w-0 transition-[grid-template-rows,opacity] duration-400
        ease-in-out motion-reduce:transition-none`,
        saved ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <Panel title="Hôm nay thế nào?">
          <CheckinForm key={entry?.id ?? 'new'} entry={entry} />
        </Panel>
      </div>
    </div>
  )
}

/** A round tick for a task or a habit of today. */
function CheckButton({
  checked,
  label,
  onClick,
}: {
  checked: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={cn(
        `flex size-5 shrink-0 items-center justify-center rounded-full border
        transition-colors outline-none focus-visible:ring-3
        focus-visible:ring-ring/50`,
        checked
          ? 'border-primary bg-primary text-primary-foreground'
          : 'hover:border-foreground/40',
      )}
    >
      {checked && <Check aria-hidden="true" className="size-3.5" />}
    </button>
  )
}

/** Today's check-in: a mood and one line, saved as the journal entry of today. */
function CheckinForm({ entry }: { entry: PlannerJournalEntry | null }) {
  const write = usePlannerWrite()
  const form = useForm({
    defaultValues: {
      mood: entry?.mood ?? 'OKAY',
      body: entry?.body ?? '',
    },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const input = { mood: value.mood, body: value.body.trim() }
        const res = await write(
          entry ? updateEntry(entry.id, input) : createEntry(input),
          {
            success: 'Đã lưu check-in hôm nay',
            error: 'Không lưu được check-in',
          },
        )
        return res.errors?.join(', ')
      },
    },
  })

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="mood">
        {(field) => (
          <Segmented
            label="Tâm trạng hôm nay"
            value={field.state.value}
            options={MOODS.map((mood) => ({
              ...mood,
              icon: MOOD_ICONS[mood.value],
              tone: MOOD_TONES[mood.value],
            }))}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
      <form.Field
        name="body"
        validators={{
          onChange: ({ value }) =>
            value.trim() ? undefined : 'Viết một dòng về hôm nay',
        }}
      >
        {(field) => (
          <Textarea
            aria-label="Một dòng về hôm nay"
            placeholder="Hôm nay có gì đáng nhớ?"
            rows={2}
            maxLength={5000}
            value={field.state.value}
            onChange={(e) => field.handleChange(e.target.value)}
          />
        )}
      </form.Field>
      <form.Subscribe selector={(s) => s.errorMap.onSubmit}>
        {(error) => <SubmitError error={error} />}
      </form.Subscribe>
      <form.Subscribe
        selector={(s) =>
          [s.canSubmit, s.isSubmitting, s.values.body.trim() !== ''] as const
        }
      >
        {([canSubmit, isSubmitting, filled]) => (
          <Button
            type="submit"
            className="self-start"
            disabled={!canSubmit || isSubmitting || !filled}
          >
            {entry ? 'Cập nhật check-in' : 'Check-in'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
