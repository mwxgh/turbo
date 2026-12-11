'use client'

import { useRouter } from 'next/navigation'

import { ImageUp, Trash2 } from 'pulsoicon-react'

import type { Me } from '@repo/types'
import { Button } from '@repo/ui/components/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card'
import { FileUploadDialog } from '@repo/ui/components/file-upload'

import { removeAvatar, setAvatar } from '@/app/(app)/account/actions'
import { useConfirm } from '@/components/confirm-dialog'
import { UserAvatar } from '@/components/user-avatar'
import { displayName } from '@/components/user-menu'
import { withToast } from '@/lib/action-toast'
import { uploadAvatar } from '@/lib/storage'

/** Same limits as the api (`AVATAR_TYPES`, `AVATAR_MAX_BYTES`). */
const ACCEPT = {
  'image/jpeg': ['.jpeg', '.jpg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
}
const MAX_BYTES = 2 * 1024 * 1024

/** Profile photo: upload a new one or remove it; the menus show it after a refresh. */
export function AvatarCard({ user }: { user: Me }) {
  const router = useRouter()
  const [confirm, confirmDialog] = useConfirm()
  const remove = async () => {
    const ok = await confirm({
      title: 'Xoá ảnh đại diện?',
      description: 'Menu sẽ hiện chữ viết tắt tên của bạn.',
      confirm: 'Xoá',
      destructive: true,
    })
    if (!ok) return
    const res = await withToast(removeAvatar(), {
      success: 'Đã xoá ảnh đại diện',
      error: 'Không xoá được ảnh đại diện',
    })
    if (!res.errors) router.refresh()
  }

  return (
    <Card>
      {confirmDialog}
      <CardHeader>
        <CardTitle>Ảnh đại diện</CardTitle>
        <CardDescription>JPEG, PNG hoặc WebP, tối đa 2 MB.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <UserAvatar user={user} className="size-16 rounded-full text-lg" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-medium">{displayName(user)}</span>
          <span className="truncate text-sm text-muted-foreground">
            {user.email ?? user.username}
          </span>
        </div>
        <div className="ml-auto flex gap-2">
          <FileUploadDialog
            trigger={
              <Button size="sm" variant="outline">
                <ImageUp aria-hidden />
                {user.avatarUrl ? 'Đổi ảnh' : 'Tải ảnh lên'}
              </Button>
            }
            title="Ảnh đại diện"
            description="Ảnh vuông trông đẹp nhất."
            accept={ACCEPT}
            maxSize={MAX_BYTES}
            maxFiles={1}
            upload={uploadAvatar}
            confirmLabel="Dùng ảnh này"
            onConfirm={async (files) => {
              const key = files[0]?.result.key
              if (!key) return
              const res = await withToast(setAvatar(key), {
                success: 'Đã đổi ảnh đại diện',
                error: 'Không đổi được ảnh đại diện',
              })
              if (res.errors) throw new Error(res.errors.join(' · '))
              router.refresh()
            }}
          />
          {user.avatarUrl && (
            <Button size="sm" variant="ghost" onClick={() => void remove()}>
              <Trash2 aria-hidden />
              Xoá
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
