'use client'

import { useForm } from '@tanstack/react-form'
import { useQueryClient } from '@tanstack/react-query'
import { Megaphone } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@repo/ui/components/field'
import { Input } from '@repo/ui/components/input'
import { Textarea } from '@repo/ui/components/textarea'

import { Panel } from '@/app/(app)/teach/_components/panel'
import { useConfirm } from '@/components/confirm-dialog'
import { withToast } from '@/lib/action-toast'
import { sendAnnouncement } from '@/lib/notification-actions'
import { notificationKeys } from '@/lib/queries/notifications'

const hrefError = (value: string) =>
  value && !/^\/(?!\/)/.test(value)
    ? 'Đường dẫn trong app, bắt đầu bằng / (ví dụ /lingo/roadmap)'
    : undefined

/** One message to every user: the bell, plus a toast for whoever is online. */
export function AnnouncementForm() {
  const queryClient = useQueryClient()
  const [confirm, confirmDialog] = useConfirm()
  const form = useForm({
    defaultValues: { title: '', body: '', href: '' },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const ok = await confirm({
          title: 'Gửi thông báo cho mọi người dùng?',
          description: `“${value.title.trim()}” sẽ tới chuông của tất cả tài khoản. Không thu hồi được.`,
          confirm: 'Gửi',
        })
        if (!ok) return undefined
        const sending = sendAnnouncement({
          title: value.title.trim(),
          body: value.body.trim() || undefined,
          href: value.href.trim() || undefined,
        })
        const res = await withToast(sending, {
          success: 'Đã gửi thông báo',
          error: 'Không gửi được thông báo',
        })
        if (res.errors) return res.errors.join(' · ')
        form.reset()
        await queryClient.invalidateQueries({
          queryKey: notificationKeys.all,
        })
        return undefined
      },
    },
  })

  return (
    <Panel
      icon={Megaphone}
      title="Gửi thông báo"
      description="Tới chuông thông báo của mọi người dùng; ai đang mở app thấy ngay."
    >
      {confirmDialog}
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.Field
          name="title"
          validators={{
            onChange: ({ value }) =>
              value.trim() ? undefined : 'Nhập tiêu đề',
          }}
        >
          {(field) => (
            <Field data-invalid={!field.state.meta.isValid}>
              <FieldLabel htmlFor="announcement-title">Tiêu đề</FieldLabel>
              <Input
                id="announcement-title"
                maxLength={200}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
            </Field>
          )}
        </form.Field>
        <form.Field name="body">
          {(field) => (
            <Field>
              <FieldLabel htmlFor="announcement-body">Nội dung</FieldLabel>
              <Textarea
                id="announcement-body"
                maxLength={1000}
                rows={3}
                value={field.state.value}
                onChange={(e) => field.handleChange(e.target.value)}
              />
            </Field>
          )}
        </form.Field>
        <form.Field
          name="href"
          validators={{ onChange: ({ value }) => hrefError(value.trim()) }}
        >
          {(field) => (
            <Field data-invalid={!field.state.meta.isValid}>
              <FieldLabel htmlFor="announcement-href">
                Mở trang (tuỳ chọn)
              </FieldLabel>
              <Input
                id="announcement-href"
                placeholder="/lingo/roadmap"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
              />
              <FieldDescription>
                Bấm vào thông báo sẽ mở trang này.
              </FieldDescription>
              <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
            </Field>
          )}
        </form.Field>
        <form.Subscribe selector={(s) => s.isSubmitting}>
          {(submitting) => (
            <Button type="submit" className="self-start" disabled={submitting}>
              {submitting ? 'Đang gửi…' : 'Gửi cho mọi người'}
            </Button>
          )}
        </form.Subscribe>
      </form>
    </Panel>
  )
}
