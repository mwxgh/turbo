'use client'

import { useForm } from '@tanstack/react-form'

import { Button } from '@repo/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@repo/ui/components/field'
import { Input } from '@repo/ui/components/input'

import { changePassword } from '@/app/(app)/account/actions'
import { withToast } from '@/lib/action-toast'

/** Same rule as the api (`ChangePasswordDto`) and the sign-up form. */
const MIN_PASSWORD = 8

/** Current password, then the new one twice; the api signs out every other device. */
export function PasswordCard() {
  const form = useForm({
    defaultValues: { currentPassword: '', newPassword: '', repeat: '' },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const res = await withToast(
          changePassword({
            currentPassword: value.currentPassword,
            newPassword: value.newPassword,
          }),
          {
            success: 'Đã đổi mật khẩu, các thiết bị khác đã bị đăng xuất',
            error: 'Không đổi được mật khẩu',
          },
        )
        if (res.errors) return res.errors.join(' · ')
        form.reset()
        return undefined
      },
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Mật khẩu</CardTitle>
        <CardDescription>
          Đổi xong, mọi thiết bị khác đang đăng nhập sẽ bị đăng xuất.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <form.Field
            name="currentPassword"
            validators={{
              onSubmit: ({ value }) =>
                value ? undefined : 'Nhập mật khẩu hiện tại',
            }}
          >
            {(field) => (
              <Field data-invalid={!field.state.meta.isValid}>
                <FieldLabel htmlFor="current-password">
                  Mật khẩu hiện tại
                </FieldLabel>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
              </Field>
            )}
          </form.Field>
          <form.Field
            name="newPassword"
            validators={{
              onSubmit: ({ value }) =>
                value.length >= MIN_PASSWORD
                  ? undefined
                  : `Ít nhất ${MIN_PASSWORD} ký tự (hiện có ${value.length})`,
            }}
          >
            {(field) => (
              <Field data-invalid={!field.state.meta.isValid}>
                <FieldLabel htmlFor="new-password">Mật khẩu mới</FieldLabel>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={128}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                <FieldDescription>
                  Ít nhất {MIN_PASSWORD} ký tự.
                </FieldDescription>
                <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
              </Field>
            )}
          </form.Field>
          <form.Field
            name="repeat"
            validators={{
              onChangeListenTo: ['newPassword'],
              onSubmit: ({ value, fieldApi }) =>
                value === fieldApi.form.getFieldValue('newPassword')
                  ? undefined
                  : 'Hai mật khẩu mới chưa khớp',
            }}
          >
            {(field) => (
              <Field data-invalid={!field.state.meta.isValid}>
                <FieldLabel htmlFor="repeat-password">
                  Nhập lại mật khẩu mới
                </FieldLabel>
                <Input
                  id="repeat-password"
                  type="password"
                  autoComplete="new-password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                <FieldError>{field.state.meta.errors.join(', ')}</FieldError>
              </Field>
            )}
          </form.Field>
          <form.Subscribe selector={(s) => s.errorMap.onSubmit}>
            {(error) =>
              error ? (
                <p role="alert" className="text-sm text-destructive">
                  {String(error)}
                </p>
              ) : null
            }
          </form.Subscribe>
          <form.Subscribe selector={(s) => s.isSubmitting}>
            {(submitting) => (
              <Button
                type="submit"
                className="self-start"
                disabled={submitting}
              >
                {submitting ? 'Đang đổi…' : 'Đổi mật khẩu'}
              </Button>
            )}
          </form.Subscribe>
        </form>
      </CardContent>
    </Card>
  )
}
