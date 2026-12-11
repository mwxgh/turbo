import type { Metadata } from 'next'

import { currentUser } from '@/lib/current-user'

import { AvatarCard } from './_components/avatar-card'
import { PasswordCard } from './_components/password-card'

export const metadata: Metadata = { title: 'Cài đặt tài khoản' }

/** The signed-in user's own settings: profile photo and password. */
export default async function AccountPage() {
  const user = await currentUser()
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">
          Cài đặt tài khoản
        </h1>
        <p className="text-muted-foreground">
          Ảnh đại diện và mật khẩu đăng nhập của bạn.
        </p>
      </div>
      {user && <AvatarCard user={user} />}
      <PasswordCard />
    </main>
  )
}
