import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { currentUser } from '@/lib/current-user'

import { AdminNav } from './_components/admin-nav'

export const metadata: Metadata = { title: 'Admin' }

/** Platform administration (ADR 0041). Admins only (the api enforces it too). */
export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const user = await currentUser()
  if (user?.role !== 'ADMIN') notFound()
  return (
    <AdminNav user={user}>
      <main
        className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-8 px-4
          py-8"
      >
        {children}
      </main>
    </AdminNav>
  )
}
