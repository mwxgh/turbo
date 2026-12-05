'use client'

import { useState } from 'react'

import { useForm } from '@tanstack/react-form'
import { useQuery } from '@tanstack/react-query'
import { Check, Flame, Pencil, Plus, Trash2 } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'
import { Field, FieldError, FieldLabel } from '@repo/ui/components/field'
import { IconButton } from '@repo/ui/components/icon-button'
import { Input } from '@repo/ui/components/input'
import { cn } from '@repo/ui/lib/utils'

import {
  ColorPicker,
  SubmitError,
} from '@/app/(app)/planner/_components/form-parts'
import {
  createHabit,
  deleteHabit,
  updateHabit,
} from '@/app/(app)/planner/actions'
import {
  useHabitDay,
  usePlannerWrite,
} from '@/app/(app)/planner/use-planner-mutations'
import { useConfirm } from '@/components/confirm-dialog'
import { DashboardHeader, EmptyState } from '@/components/dashboard'
import { colorOf, lastDays, shortWeekday, todayKey } from '@/lib/planner'
import {
  type HabitWithDays,
  plannerHabitsQueryOptions,
} from '@/lib/queries/planner'

/** Days a card lets you tick or fix. */
const WEEK = 7
/** Days the "done" count covers. */
const MONTH = 30

/** /planner/habits: every habit with its last days to tick, streaks and the add / edit dialog. */
export function HabitsView() {
  const { data: habits = [] } = useQuery(plannerHabitsQueryOptions())
  const habitDay = useHabitDay()
  const write = usePlannerWrite()
  const [confirm, confirmDialog] = useConfirm()
  const [draft, setDraft] = useState<HabitWithDays | 'new' | null>(null)
  const today = todayKey()
  const week = lastDays(WEEK, today)
  const month = new Set(lastDays(MONTH, today))

  async function remove(habit: HabitWithDays) {
    const ok = await confirm({
      title: 'Xoá thói quen này?',
      description: `“${habit.name}” và mọi ngày đã đánh dấu sẽ bị xoá.`,
      confirm: 'Xoá',
      destructive: true,
    })
    if (ok)
      await write(deleteHabit(habit.id), {
        success: 'Đã xoá thói quen',
        error: 'Không xoá được thói quen',
      })
  }

  return (
    <>
      <DashboardHeader
        title="Thói quen"
        description="Những việc nhỏ bạn muốn làm gần như mỗi ngày. Bấm vào một ngày để đánh dấu hoặc sửa lại."
      >
        <Button onClick={() => setDraft('new')}>
          <Plus aria-hidden="true" />
          Thêm thói quen
        </Button>
      </DashboardHeader>

      {habits.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {habits.map((habit) => {
            const done = new Set(habit.days)
            const recent = habit.days.filter((d) => month.has(d)).length
            return (
              <li
                key={habit.id}
                className="flex flex-col gap-4 rounded-xl border bg-card p-5
                  shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-1.5 size-2.5 shrink-0 rounded-full',
                      colorOf(habit).dot,
                    )}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <h2 className="font-medium">{habit.name}</h2>
                    {habit.why && (
                      <p className="text-sm text-muted-foreground">
                        {habit.why}
                      </p>
                    )}
                  </div>
                  <IconButton
                    label={`Sửa “${habit.name}”`}
                    variant="ghost"
                    onClick={() => setDraft(habit)}
                  >
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label={`Xoá “${habit.name}”`}
                    variant="ghost"
                    onClick={() => void remove(habit)}
                  >
                    <Trash2 />
                  </IconButton>
                </div>

                <ol className="grid grid-cols-7 gap-1.5">
                  {week.map((day) => {
                    const checked = done.has(day)
                    return (
                      <li
                        key={day}
                        className="flex flex-col items-center gap-1"
                      >
                        <span className="text-xs text-muted-foreground">
                          {shortWeekday(day).split(' ')[0]}
                        </span>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={checked}
                          aria-label={`${habit.name}, ${shortWeekday(day)}`}
                          onClick={() => void habitDay(habit, day, !checked)}
                          className={cn(
                            `flex size-9 items-center justify-center rounded-lg
                              border transition-colors outline-none
                              focus-visible:ring-3 focus-visible:ring-ring/50`,
                            checked
                              ? `border-primary bg-primary
                                text-primary-foreground`
                              : 'hover:bg-muted',
                            day === today && !checked && 'border-primary/60',
                          )}
                        >
                          {checked && (
                            <Check aria-hidden="true" className="size-4" />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ol>

                <p
                  className="flex items-center gap-1.5 text-sm
                    text-muted-foreground"
                >
                  <Flame aria-hidden="true" className="size-4" />
                  {habit.streak.current} ngày liền · dài nhất{' '}
                  {habit.streak.best} · {recent}/{MONTH} ngày gần đây
                </p>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState>
          Chưa có thói quen nào. Chọn một việc nhỏ làm được hầu hết các ngày, ví
          dụ đọc sách 20 phút.
        </EmptyState>
      )}

      <Dialog
        open={draft !== null}
        onOpenChange={(open) => !open && setDraft(null)}
      >
        <DialogContent className="sm:max-w-md">
          {draft && (
            <HabitForm
              key={draft === 'new' ? 'new' : draft.id}
              habit={draft === 'new' ? undefined : draft}
              onClose={() => setDraft(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </>
  )
}

function HabitForm({
  habit,
  onClose,
}: {
  habit?: HabitWithDays
  onClose: () => void
}) {
  const write = usePlannerWrite()
  const form = useForm({
    defaultValues: {
      name: habit?.name ?? '',
      why: habit?.why ?? '',
      color: habit?.color ?? 'emerald',
    },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const input = {
          name: value.name.trim(),
          why: value.why.trim() || null,
          color: value.color,
        }
        const res = await write(
          habit ? updateHabit(habit.id, input) : createHabit(input),
          {
            success: habit ? 'Đã lưu thói quen' : 'Đã thêm thói quen',
            error: habit
              ? 'Không lưu được thói quen'
              : 'Không thêm được thói quen',
          },
        )
        return res.errors?.join(', ')
      },
    },
    onSubmit: onClose,
  })

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <DialogHeader>
        <DialogTitle>{habit ? 'Sửa thói quen' : 'Thói quen mới'}</DialogTitle>
      </DialogHeader>

      <form.Field
        name="name"
        validators={{
          onChange: ({ value }) =>
            value.trim().length < 2 ? 'Tên cần ít nhất 2 ký tự' : undefined,
        }}
      >
        {(field) => {
          const invalid =
            field.state.meta.isTouched && !field.state.meta.isValid
          return (
            <Field data-invalid={invalid}>
              <FieldLabel htmlFor="habit-name">Tên thói quen</FieldLabel>
              <Input
                id="habit-name"
                autoFocus
                maxLength={80}
                placeholder="Đọc sách 20 phút"
                aria-invalid={invalid}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              {invalid && (
                <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
              )}
            </Field>
          )
        }}
      </form.Field>

      <form.Field name="why">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="habit-why">Vì sao (không bắt buộc)</FieldLabel>
            <Input
              id="habit-why"
              maxLength={300}
              placeholder="Đầu óc thư thái trước khi ngủ"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name="color">
        {(field) => (
          <Field>
            <FieldLabel>Màu</FieldLabel>
            <ColorPicker
              value={field.state.value}
              onChange={field.handleChange}
            />
          </Field>
        )}
      </form.Field>

      <form.Subscribe selector={(s) => s.errorMap.onSubmit}>
        {(error) => <SubmitError error={error} />}
      </form.Subscribe>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Huỷ
        </Button>
        <form.Subscribe
          selector={(s) => [s.canSubmit, s.isSubmitting] as const}
        >
          {([canSubmit, isSubmitting]) => (
            <Button type="submit" disabled={!canSubmit || isSubmitting}>
              {habit ? 'Lưu' : 'Thêm thói quen'}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}
