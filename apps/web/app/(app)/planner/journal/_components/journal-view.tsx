'use client'

import { useState } from 'react'

import { useForm } from '@tanstack/react-form'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'
import { NotebookPen, Pencil, Shuffle, Trash2 } from 'pulsoicon-react'

import type { PlannerJournalEntry, PlannerMood } from '@repo/types'
import { Button } from '@repo/ui/components/button'
import { DebouncedInput } from '@repo/ui/components/data-table'
import { DatePicker } from '@repo/ui/components/date-picker'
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
import { Textarea } from '@repo/ui/components/textarea'
import { formatDate } from '@repo/utils'

import {
  ListPager,
  MOOD_ICONS,
  Segmented,
  SubmitError,
} from '@/app/(app)/planner/_components/form-parts'
import {
  createEntry,
  deleteEntry,
  updateEntry,
} from '@/app/(app)/planner/actions'
import { usePlannerWrite } from '@/app/(app)/planner/use-planner-mutations'
import { useConfirm } from '@/components/confirm-dialog'
import { DashboardHeader, EmptyState } from '@/components/dashboard'
import {
  JOURNAL_PROMPTS,
  MOODS,
  journalParsers,
  moodLabel,
  plannerListQuery,
  todayKey,
} from '@/lib/planner'
import { plannerJournalQueryOptions } from '@/lib/queries/planner'

type MoodFilter = PlannerMood | 'ALL'
const MOOD_FILTERS: { value: MoodFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  ...MOODS,
]

const dayLabel = (date: string) =>
  formatDate(`${date.slice(0, 10)}T12:00:00Z`, 'EEEE, dd/MM/yyyy')

/** /planner/journal: entries newest day first, search and mood filter in the URL, write / edit dialog. */
export function JournalView() {
  const [state, setState] = useQueryStates(journalParsers)
  const { data } = useQuery({
    ...plannerJournalQueryOptions(plannerListQuery(state)),
    placeholderData: keepPreviousData,
  })
  const write = usePlannerWrite()
  const [confirm, confirmDialog] = useConfirm()
  const [draft, setDraft] = useState<PlannerJournalEntry | 'new' | null>(null)
  const filtered = Boolean(state.keyword || state.mood)

  async function remove(entry: PlannerJournalEntry) {
    const ok = await confirm({
      title: 'Xoá trang nhật ký này?',
      description: `Trang ngày ${dayLabel(entry.date)} sẽ bị xoá vĩnh viễn.`,
      confirm: 'Xoá',
      destructive: true,
    })
    if (ok)
      await write(deleteEntry(entry.id), {
        success: 'Đã xoá trang nhật ký',
        error: 'Không xoá được trang nhật ký',
      })
  }

  return (
    <>
      <DashboardHeader
        title="Nhật ký"
        description="Vài dòng mỗi ngày: việc đã làm, điều đáng nhớ, ngày đó thế nào."
      >
        <Button onClick={() => setDraft('new')}>
          <NotebookPen aria-hidden="true" />
          Viết nhật ký
        </Button>
      </DashboardHeader>

      <div className="flex flex-wrap items-center gap-3">
        <DebouncedInput
          type="search"
          aria-label="Tìm trong nhật ký"
          placeholder="Tìm trong nhật ký…"
          className="max-w-xs"
          value={state.keyword ?? ''}
          onChange={(keyword) =>
            void setState({ keyword: keyword || null, page: 1 })
          }
        />
        <div className="w-72">
          <Segmented
            label="Lọc theo tâm trạng"
            value={state.mood ?? 'ALL'}
            options={MOOD_FILTERS}
            onChange={(mood) =>
              void setState({ mood: mood === 'ALL' ? null : mood, page: 1 })
            }
          />
        </div>
      </div>

      {data?.items.length ? (
        <ol className="flex flex-col gap-4">
          {data.items.map((entry) => {
            const Mood = entry.mood && MOOD_ICONS[entry.mood]
            return (
              <li
                key={entry.id}
                className="flex flex-col gap-2 rounded-xl border bg-card p-5
                  shadow-xs"
              >
                <div className="flex items-start gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p
                      className="flex items-center gap-2 text-sm
                        text-muted-foreground"
                    >
                      {dayLabel(entry.date)}
                      {Mood && (
                        <span className="flex items-center gap-1">
                          <Mood aria-hidden="true" className="size-4" />
                          {moodLabel(entry.mood!)}
                        </span>
                      )}
                    </p>
                    {entry.title && (
                      <h2 className="font-medium">{entry.title}</h2>
                    )}
                  </div>
                  <IconButton
                    label="Sửa trang nhật ký"
                    variant="ghost"
                    onClick={() => setDraft(entry)}
                  >
                    <Pencil />
                  </IconButton>
                  <IconButton
                    label="Xoá trang nhật ký"
                    variant="ghost"
                    onClick={() => void remove(entry)}
                  >
                    <Trash2 />
                  </IconButton>
                </div>
                {entry.prompt && (
                  <p className="text-sm text-muted-foreground italic">
                    {entry.prompt}
                  </p>
                )}
                <p className="text-sm whitespace-pre-wrap">{entry.body}</p>
              </li>
            )
          })}
        </ol>
      ) : (
        <EmptyState>
          {filtered
            ? 'Không có trang nào khớp. Thử từ khác hoặc bỏ lọc tâm trạng.'
            : 'Chưa có trang nhật ký nào. Viết vài dòng về hôm nay.'}
        </EmptyState>
      )}

      <ListPager
        page={state.page}
        totalPages={data?.totalPages ?? 0}
        onPage={(page) => void setState({ page })}
      />

      <Dialog
        open={draft !== null}
        onOpenChange={(open) => !open && setDraft(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {draft && (
            <EntryForm
              key={draft === 'new' ? 'new' : draft.id}
              entry={draft === 'new' ? undefined : draft}
              onClose={() => setDraft(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </>
  )
}

function EntryForm({
  entry,
  onClose,
}: {
  entry?: PlannerJournalEntry
  onClose: () => void
}) {
  const write = usePlannerWrite()
  const [promptIndex, setPromptIndex] = useState(() =>
    Math.floor(Math.random() * JOURNAL_PROMPTS.length),
  )
  const form = useForm({
    defaultValues: {
      date: entry?.date.slice(0, 10) ?? todayKey(),
      mood: entry?.mood ?? 'OKAY',
      title: entry?.title ?? '',
      prompt: entry?.prompt ?? '',
      body: entry?.body ?? '',
    },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const input = {
          date: value.date,
          mood: value.mood,
          title: value.title.trim() || null,
          prompt: value.prompt || null,
          body: value.body.trim(),
        }
        const res = await write(
          entry ? updateEntry(entry.id, input) : createEntry(input),
          {
            success: 'Đã lưu nhật ký',
            error: 'Không lưu được nhật ký',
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
        <DialogTitle>{entry ? 'Sửa nhật ký' : 'Viết nhật ký'}</DialogTitle>
      </DialogHeader>

      <div className="grid gap-3 sm:grid-cols-2">
        <form.Field name="date">
          {(field) => (
            <Field>
              <FieldLabel>Ngày</FieldLabel>
              <DatePicker
                value={field.state.value}
                onChange={(value) => field.handleChange(value || todayKey())}
                max={todayKey()}
              />
            </Field>
          )}
        </form.Field>
        <form.Field name="mood">
          {(field) => (
            <Field>
              <FieldLabel>Tâm trạng</FieldLabel>
              <Segmented
                label="Tâm trạng"
                value={field.state.value}
                options={MOODS}
                onChange={field.handleChange}
              />
            </Field>
          )}
        </form.Field>
      </div>

      <form.Field name="title">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="entry-title">
              Tiêu đề (không bắt buộc)
            </FieldLabel>
            <Input
              id="entry-title"
              maxLength={200}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name="prompt">
        {(field) =>
          field.state.value ? (
            <p
              className="flex items-start justify-between gap-2 text-sm
                text-muted-foreground italic"
            >
              {field.state.value}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => field.handleChange('')}
              >
                Bỏ gợi ý
              </Button>
            </p>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 text-muted-foreground">
                Gợi ý: {JOURNAL_PROMPTS[promptIndex]}
              </span>
              <IconButton
                type="button"
                label="Gợi ý khác"
                variant="ghost"
                onClick={() =>
                  setPromptIndex((i) => (i + 1) % JOURNAL_PROMPTS.length)
                }
              >
                <Shuffle />
              </IconButton>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  field.handleChange(JOURNAL_PROMPTS[promptIndex]!)
                }
              >
                Dùng gợi ý
              </Button>
            </div>
          )
        }
      </form.Field>

      <form.Field
        name="body"
        validators={{
          onChange: ({ value }) =>
            value.trim() ? undefined : 'Viết ít nhất vài chữ',
        }}
      >
        {(field) => {
          const invalid =
            field.state.meta.isTouched && !field.state.meta.isValid
          return (
            <Field data-invalid={invalid}>
              <FieldLabel htmlFor="entry-body">Nội dung</FieldLabel>
              <Textarea
                id="entry-body"
                rows={6}
                maxLength={5000}
                aria-invalid={invalid}
                placeholder="Bắt đầu từ đâu cũng được…"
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
              Lưu
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}
