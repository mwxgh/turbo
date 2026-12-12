import { AppHeader } from '@/components/app-header'
import { TodayToasts } from '@/components/today-toasts'
import { currentUser } from '@/lib/current-user'

/** Signed-in area: every page here needs a session (proxy.ts). */
export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const user = await currentUser()
  return (
    <>
      <AppHeader user={user} />
      {user && <TodayToasts />}
      {children}
    </>
  )
}
