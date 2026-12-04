import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { currentUser } from '@/lib/current-user'

import { TeachNav } from './_components/teach-nav'

export const metadata: Metadata = { title: 'Lingo · Ra đề' }

/** Teacher site: write, generate, review and publish tests. Admins only (the api enforces it too). */
export default async function TeachLayout({ children }: LayoutProps<'/teach'>) {
  const user = await currentUser()
  if (user?.role !== 'ADMIN') notFound()
  return (
    <TeachNav user={user}>
      <main
        className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-8 px-4
          py-8"
      >
        {children}
      </main>
    </TeachNav>
  )
}
