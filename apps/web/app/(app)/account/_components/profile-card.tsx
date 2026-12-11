'use client'

import { useRouter } from 'next/navigation'

import { useForm } from '@tanstack/react-form'

import type { Me } from '@repo/types'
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

import { updateProfile } from '@/app/(app)/account/actions'
import { withToast } from '@/lib/action-toast'

/** Same rule as the api (`RegisterDto.username`). */
const USERNAME = /^[a-z0-9._-]{3,50}$/

const checkUsername = (value: string) =>
  !value || USERNAME.test(value.trim().toLowerCase())
    ? undefined
    : '3–50 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang'

/** Display name and username (also a sign-in handle); the menus show them after a refresh. */
export function ProfileCard({ user }: { user: Me }) {
  const router = useRouter()
  const form = useForm({
    defaultValues: { name: user.name ?? '', username: user.username ?? '' },
    validators: {
      onSubmitAsync: async ({ value }) => {
        const username = value.username.trim().toLowerCase()
        const res = await withToast(
          updateProfile({
            name: value.name.trim(),
            // The api cannot remove a username: an empty field leaves it as it is
            ...(username && username !== user.username && { username }),
          }),
          {
            success: 'Đã lưu thông tin',
            error: 'Không lưu được thông tin',
          },
        )
        if (res.errors) return res.errors.join(' · ')
        router.refresh()
        return undefined
      },
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Thông tin</CardTitle>
        <CardDescription>
          Tên hiện trong menu. Username dùng để đăng nhập thay cho email.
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
          <form.Field name="name">
            {(field) => (
              <Field>
                <FieldLabel htmlFor="profile-name">Tên hiển thị</FieldLabel>
                <Input
                  id="profile-name"
                  autoComplete="name"
                  maxLength={100}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
                <FieldDescription>
                  Để trống thì menu hiện username hoặc email.
                </FieldDescription>
              </Field>
            )}
          </form.Field>
          <form.Field
            name="username"
            validators={{
              onBlur: ({ value }) => checkUsername(value),
              onSubmit: ({ value }) => checkUsername(value),
            }}
          >
            {(field) => (
              <Field data-invalid={!field.state.meta.isValid}>
                <FieldLabel htmlFor="profile-username">Username</FieldLabel>
                <Input
                  id="profile-username"
                  autoComplete="username"
                  maxLength={50}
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
                {submitting ? 'Đang lưu…' : 'Lưu thông tin'}
              </Button>
            )}
          </form.Subscribe>
        </form>
      </CardContent>
    </Card>
  )
}
