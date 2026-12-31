'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useForm } from '@tanstack/react-form'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  Check,
  Flame,
  ListTodo,
  Repeat,
  TriangleAlert,
} from 'pulsoicon-react'

import type { PlannerJournalEntry, PlannerTask } from '@repo/types'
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
import {
  type PlannerTaskInput,
  createEntry,
  updateEntry,
} from '@/app/(app)/planner/actions'
import { DayTimeline } from '@/app/(app)/planner/calendar/_components/day-view'
import { draggableTask } from '@/app/(app)/planner/calendar/_components/drag'
import {
  TaskDialog,
  type TaskDraft,
} from '@/app/(app)/planner/calendar/_components/task-dialog'
import {
  useDeleteTask,
  useHabitDay,
  useMoveTask,
  usePlannerWrite,
  useRollOver,
  useTaskActions,
} from '@/app/(app)/planner/use-planner-mutations'
import { AgendaList } from '@/components/agenda-list'
import { useConfirm } from '@/components/confirm-dialog'
import {
  DashboardGrid,
  DashboardHeader,
  EmptyState,
  Panel,
  StatCard,
  StatGrid,
} from '@/components/dashboard'
import {
  MOODS,
  byPosition,
  byTime,
  calendarDayHref,
  colorOf,
  greeting,
  repeatLabel,
  shortWeekday,
  taskDay,
  timeLabel,
} from '@/lib/planner'
import {
  plannerDashboardQueryOptions,
  plannerTasksQueryOptions,
} from '@/lib/queries/planner'

import { QuickAddPanel } from './quick-add-panel'

/**
 * /planner, the hub of the day: capture a task, clear what is overdue, plan today on its
 * timeline (drag from the inbox), tick tasks and habits, see the other apps, close the day.
 */
export function TodayView() {
  const { data: dash } = useQuery(plannerDashboardQueryOptions())
  const today = dash?.today ?? ''
  // Today's tasks and the inbox from the range cache, so ticks and drags move at once
  const { data: tasks = [] } = useQuery({
    ...plannerTasksQueryOptions({ from: today, to: today }),
    enabled: today !== '',
  })
  const move = useMoveTask()
  const habitDay = useHabitDay()
  const rollOver = useRollOver()
  const actions = useTaskActions()
  const remove = useDeleteTask()
  const [confirm, confirmDialog] = useConfirm()
  const [draft, setDraft] = useState<TaskDraft | null>(null)

  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Planner. Thử tải lại trang.
      </p>
    )

  const { stats } = dash
  const others = dash.agenda.filter((item) => item.app !== 'planner')
  const ofToday = tasks.filter((task) => taskDay(task) === today).sort(byTime)
  const inbox = tasks
    .filter((task) => taskDay(task) === null && task.status !== 'DONE')
    .sort(byPosition)
  const done = ofToday.filter((task) => task.status === 'DONE').length
  const todayLabel = formatDate(`${today}T12:00:00Z`, "EEEE, d 'tháng' M")

  const toggle = (task: PlannerTask) => {
    const finished = task.status === 'DONE'
    move.mutate({
      id: task.id,
      patch: { status: finished ? 'TODO' : 'DONE' },
      message: finished
        ? 'Đã mở lại việc'
        : task.repeat
          ? `Xong. Lần tới: ${repeatLabel(task.repeat).toLowerCase()}`
          : 'Đã xong việc',
    })
  }
  const toToday = (task: PlannerTask) =>
    move.mutate({
      id: task.id,
      patch: { date: today },
      message: 'Đã chuyển sang hôm nay',
    })
  const schedule = (id: string, day: string, startMinute: number | null) =>
    move.mutate({
      id,
      patch: { date: day, startMinute },
      message: startMinute === null ? 'Đã xếp vào hôm nay' : 'Đã xếp giờ',
    })
  const resize = (task: PlannerTask, durationMinutes: number) =>
    move.mutate({
      id: task.id,
      patch: { durationMinutes },
      message: 'Đã đổi thời lượng',
    })
  const destroy = async (task: PlannerTask) => {
    const ok = await confirm({
      title: 'Xoá việc này?',
      description: `“${task.title}” sẽ bị xoá vĩnh viễn.`,
      confirm: 'Xoá',
      destructive: true,
    })
    if (!ok) return
    setDraft(null)
    remove.mutate(task.id)
  }
  const open = (task: PlannerTask) => setDraft({ task })
  const create = (defaults: PlannerTaskInput) => setDraft({ defaults })

  return (
    <>
      <DashboardHeader
        title={greeting()}
        description={`${todayLabel}: ${done}/${ofToday.length} việc xong.`}
      >
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/planner/calendar?view=week" />}
        >
          <CalendarDays aria-hidden="true" />
          Mở lịch
        </Button>
      </DashboardHeader>

      <section
        aria-label="Thêm việc nhanh"
        className="rounded-xl border bg-card p-4 shadow-xs"
      >
        <QuickAddPanel />
      </section>

      <StatGrid label="Hôm nay">
        <StatCard
          icon={ListTodo}
          label="Việc hôm nay"
          value={done}
          hint={`/ ${ofToday.length} đã xong`}
        />
        <StatCard
          icon={TriangleAlert}
          label="Quá hạn"
          value={stats.overdue}
          hint="việc chưa xong"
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

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {dash.overdue.length > 0 && (
            <Panel title={`Quá hạn · ${dash.overdue.length}`}>
              <div className="flex flex-col gap-3">
                <ul className="flex flex-col gap-1">
                  {dash.overdue.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <TriangleAlert
                        aria-hidden="true"
                        className="size-4 shrink-0 text-destructive"
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {task.title}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {shortWeekday(taskDay(task)!)}
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => toToday(task)}
                        aria-label={`Chuyển “${task.title}” sang hôm nay`}
                      >
                        Hôm nay
                      </Button>
                    </li>
                  ))}
                </ul>
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={() => void rollOver()}
                >
                  Dời hết sang hôm nay
                </Button>
              </div>
            </Panel>
          )}

          <Panel
            title="Kế hoạch hôm nay"
            action={{ href: calendarDayHref(today), label: 'Xem cả ngày' }}
          >
            {ofToday.length ? (
              <ul className="flex flex-col gap-1">
                {ofToday.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={toggle}
                    onOpen={open}
                  />
                ))}
              </ul>
            ) : (
              <EmptyState>
                Chưa có việc nào cho hôm nay. Gõ ở ô trên, hoặc kéo một việc từ
                Hộp thư vào lịch bên cạnh.
              </EmptyState>
            )}
          </Panel>

          <Panel title={`Hộp thư · ${inbox.length}`}>
            {inbox.length ? (
              <ul className="flex flex-col gap-1">
                {inbox.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={toggle}
                    onOpen={open}
                    draggable
                  >
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toToday(task)}
                      aria-label={`Làm “${task.title}” hôm nay`}
                    >
                      Hôm nay
                    </Button>
                  </TaskRow>
                ))}
              </ul>
            ) : (
              <EmptyState>
                Trống. Việc chưa có ngày (gõ không kèm ngày) sẽ nằm ở đây.
              </EmptyState>
            )}
          </Panel>

          <DashboardGrid>
            <Panel
              title="Thói quen hôm nay"
              action={{ href: '/planner/habits', label: 'Tất cả' }}
            >
              {dash.habits.length ? (
                <ul className="flex flex-col gap-1">
                  {dash.habits.map((habit) => (
                    <li
                      key={habit.id}
                      className="flex items-center gap-3 text-sm"
                    >
                      <CheckButton
                        checked={habit.doneToday}
                        label={habit.name}
                        onClick={() =>
                          void habitDay(habit, today, !habit.doneToday)
                        }
                      />
                      <span className="min-w-0 flex-1 truncate">
                        {habit.name}
                      </span>
                      <span className="shrink-0 text-muted-foreground">
                        {habit.streak} ngày liền
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>
                  Chưa có thói quen nào. Thêm một việc nhỏ bạn muốn làm mỗi
                  ngày.
                </EmptyState>
              )}
            </Panel>

            <Panel title="Ở các app khác">
              {others.length ? (
                <AgendaList items={others} />
              ) : (
                <EmptyState>
                  Hôm nay không có gì cần làm ở Lingo hay Studio.
                </EmptyState>
              )}
            </Panel>
          </DashboardGrid>

          <Panel title="Tổng kết ngày">
            <CheckinForm key={dash.checkin?.id ?? 'new'} entry={dash.checkin} />
          </Panel>
        </div>

        <section
          aria-label="Lịch hôm nay"
          className="flex flex-col gap-3 lg:sticky lg:top-20"
        >
          <h2 className="font-medium">Lịch hôm nay</h2>
          <DayTimeline
            day={today}
            today={today}
            tasks={tasks}
            onCreate={(day, startMinute) => create({ date: day, startMinute })}
            onOpen={open}
            onSchedule={schedule}
            onResize={resize}
          />
        </section>
      </div>

      <TaskDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSubmit={(input, task) =>
          task ? actions.update(task.id, input) : actions.create(input)
        }
        onDelete={(task) => void destroy(task)}
      />
      {confirmDialog}
    </>
  )
}

/** One task of Today or the inbox: tick, colour, title (opens it), time and repeat. */
function TaskRow({
  task,
  onToggle,
  onOpen,
  draggable = false,
  children,
}: {
  task: PlannerTask
  onToggle: (task: PlannerTask) => void
  onOpen: (task: PlannerTask) => void
  draggable?: boolean
  children?: React.ReactNode
}) {
  const done = task.status === 'DONE'
  return (
    <li
      {...(draggable && draggableTask(task.id))}
      className={cn(
        'flex items-center gap-3 rounded-lg text-sm',
        draggable &&
          'cursor-grab active:cursor-grabbing data-[dragging=true]:opacity-40',
      )}
    >
      <CheckButton
        checked={done}
        label={task.title}
        onClick={() => onToggle(task)}
      />
      <span className={cn('size-2 shrink-0 rounded-full', colorOf(task).dot)} />
      <button
        type="button"
        onClick={() => onOpen(task)}
        className={cn(
          `min-w-0 flex-1 truncate py-1 text-left outline-none hover:underline
          focus-visible:underline`,
          done && 'text-muted-foreground line-through',
        )}
      >
        {task.title}
      </button>
      {task.repeat && (
        <Repeat
          aria-label={repeatLabel(task.repeat)}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      )}
      <span className="shrink-0 text-muted-foreground tabular-nums">
        {timeLabel(task)}
      </span>
      {children}
    </li>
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

/** Close the day: a mood and one line, saved as (or into) today's journal entry. */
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
            success: 'Đã lưu tổng kết hôm nay',
            error: 'Không lưu được tổng kết',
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
            placeholder="Hôm nay xong gì, vướng gì, mai làm gì trước?"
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
            {entry ? 'Cập nhật tổng kết' : 'Lưu tổng kết'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  )
}
