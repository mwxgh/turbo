'use client'

import { useState } from 'react'

import { useForm } from '@tanstack/react-form'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'
import { Pencil, Pin, PinOff, Plus, Trash2 } from 'pulsoicon-react'

import type { PlannerNote } from '@repo/types'
import { Badge } from '@repo/ui/components/badge'
import { Button } from '@repo/ui/components/button'
import { DebouncedInput } from '@repo/ui/components/data-table'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'
import { Field, FieldLabel } from '@repo/ui/components/field'
import { IconButton } from '@repo/ui/components/icon-button'
import { Input } from '@repo/ui/components/input'
import { Textarea } from '@repo/ui/components/textarea'
import { cn } from '@repo/ui/lib/utils'
import { fromNow } from '@repo/utils'

import {
  ListPager,
  Segmented,
  SubmitError,
} from '@/app/(app)/planner/_components/form-parts'
import { createNote, deleteNote, updateNote } from '@/app/(app)/planner/actions'
import { usePlannerWrite } from '@/app/(app)/planner/use-planner-mutations'
import { useConfirm } from '@/components/confirm-dialog'
import { DashboardHeader, EmptyState } from '@/components/dashboard'
import { NOTE_TAGS, notesParsers, plannerListQuery } from '@/lib/planner'
import { plannerNotesQueryOptions } from '@/lib/queries/planner'

const ALL = 'Tất cả'
const NO_TAG = 'Không nhãn'
const TAG_FILTERS = [ALL, ...NOTE_TAGS].map((tag) => ({
  value: tag,
  label: tag,
}))
const TAG_CHOICES = [NO_TAG, ...NOTE_TAGS].map((tag) => ({
  value: tag,
  label: tag,
}))

/** /planner/notes: cards, pinned first; search and tag filter in the URL; pin, edit, delete. */
export function NotesView() {
  const [state, setState] = useQueryStates(notesParsers)
  const { data } = useQuery({
    ...plannerNotesQueryOptions(plannerListQuery(state)),
    placeholderData: keepPreviousData,
  })
  const write = usePlannerWrite()
  const [confirm, confirmDialog] = useConfirm()
  const [draft, setDraft] = useState<PlannerNote | 'new' | null>(null)
  const filtered = Boolean(state.keyword || state.tag)

  async function remove(note: PlannerNote) {
    const ok = await confirm({
      title: 'Xoá ghi chú này?',
      description: `“${note.title || 'Không có tiêu đề'}” sẽ bị xoá vĩnh viễn.`,
      confirm: 'Xoá',
      destructive: true,
    })
    if (ok)
      await write(deleteNote(note.id), {
        success: 'Đã xoá ghi chú',
        error: 'Không xoá được ghi chú',
      })
  }

  const togglePin = (note: PlannerNote) =>
    write(updateNote(note.id, { pinned: !note.pinned }), {
      success: note.pinned ? 'Đã bỏ ghim' : 'Đã ghim lên đầu',
      error: 'Không lưu được ghi chú',
    })

  return (
    <>
      <DashboardHeader
        title="Ghi chú"
        description="Ý tưởng, danh sách, kế hoạch dài hơn một việc. Ghim cái quan trọng để thấy nó ở Tổng quan."
      >
        <Button onClick={() => setDraft('new')}>
          <Plus aria-hidden="true" />
          Ghi chú mới
        </Button>
      </DashboardHeader>

      <div className="flex flex-wrap items-center gap-3">
        <DebouncedInput
          type="search"
          aria-label="Tìm ghi chú"
          placeholder="Tìm ghi chú…"
          className="max-w-xs"
          value={state.keyword ?? ''}
          onChange={(keyword) =>
            void setState({ keyword: keyword || null, page: 1 })
          }
        />
        <div className="w-full max-w-md">
          <Segmented
            label="Lọc theo nhãn"
            value={state.tag ?? ALL}
            options={TAG_FILTERS}
            onChange={(tag) =>
              void setState({ tag: tag === ALL ? null : tag, page: 1 })
            }
          />
        </div>
      </div>

      {data?.items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((note) => (
            <li
              key={note.id}
              className={cn(
                'flex flex-col gap-2 rounded-xl border bg-card p-5 shadow-xs',
                note.pinned && 'border-primary/40',
              )}
            >
              <div className="flex items-start gap-1">
                <h2 className="min-w-0 flex-1 font-medium break-words">
                  {note.title || 'Không có tiêu đề'}
                </h2>
                <IconButton
                  label={note.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                  variant="ghost"
                  aria-pressed={note.pinned}
                  onClick={() => void togglePin(note)}
                >
                  {note.pinned ? <PinOff /> : <Pin />}
                </IconButton>
                <IconButton
                  label="Sửa ghi chú"
                  variant="ghost"
                  onClick={() => setDraft(note)}
                >
                  <Pencil />
                </IconButton>
                <IconButton
                  label="Xoá ghi chú"
                  variant="ghost"
                  onClick={() => void remove(note)}
                >
                  <Trash2 />
                </IconButton>
              </div>
              {note.body && (
                <p
                  className="line-clamp-6 text-sm whitespace-pre-wrap
                    text-muted-foreground"
                >
                  {note.body}
                </p>
              )}
              <p
                className="mt-auto flex items-center gap-2 pt-1 text-xs
                  text-muted-foreground"
              >
                {note.tag && <Badge variant="secondary">{note.tag}</Badge>}
                Sửa {fromNow(note.updatedAt)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>
          {filtered
            ? 'Không có ghi chú nào khớp. Thử từ khác hoặc bỏ lọc nhãn.'
            : 'Chưa có ghi chú nào. Bấm “Ghi chú mới” để viết một kế hoạch, một danh sách hay một ý tưởng.'}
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
            <NoteForm
              key={draft === 'new' ? 'new' : draft.id}
              note={draft === 'new' ? undefined : draft}
              onClose={() => setDraft(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </>
  )
}

function NoteForm({
  note,
  onClose,
}: {
  note?: PlannerNote
  onClose: () => void
}) {
  const write = usePlannerWrite()
  const form = useForm({
    defaultValues: {
      title: note?.title ?? '',
      tag: note?.tag ?? NO_TAG,
      body: note?.body ?? '',
    },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const input = {
          title: value.title.trim(),
          tag: value.tag === NO_TAG ? null : value.tag,
          body: value.body.trim(),
        }
        if (!input.title && !input.body) return 'Ghi chú đang trống'
        const res = await write(
          note ? updateNote(note.id, input) : createNote(input),
          {
            success: note ? 'Đã lưu ghi chú' : 'Đã thêm ghi chú',
            error: 'Không lưu được ghi chú',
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
        <DialogTitle>{note ? 'Sửa ghi chú' : 'Ghi chú mới'}</DialogTitle>
      </DialogHeader>

      <form.Field name="title">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="note-title">Tiêu đề</FieldLabel>
            <Input
              id="note-title"
              autoFocus
              maxLength={200}
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name="tag">
        {(field) => (
          <Field>
            <FieldLabel>Nhãn</FieldLabel>
            <Segmented
              label="Nhãn"
              value={field.state.value}
              options={TAG_CHOICES}
              onChange={field.handleChange}
            />
          </Field>
        )}
      </form.Field>

      <form.Field name="body">
        {(field) => (
          <Field>
            <FieldLabel htmlFor="note-body">Nội dung</FieldLabel>
            <Textarea
              id="note-body"
              rows={8}
              maxLength={10000}
              placeholder="Viết gì cũng được…"
              value={field.state.value}
              onChange={(e) => field.handleChange(e.target.value)}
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
              Lưu
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  )
}
