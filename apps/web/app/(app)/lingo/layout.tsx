import type { Metadata } from 'next'

import { appById } from '@/lib/apps'
import { currentUser } from '@/lib/current-user'

import { LingoNav } from './_components/lingo-nav'
import { TutorBubble } from './_components/tutor-bubble'

export const metadata: Metadata = { title: appById('lingo').name }

export default async function LingoLayout({ children }: LayoutProps<'/lingo'>) {
  const user = await currentUser()
  return (
    <LingoNav user={user}>
      {children}
      <TutorBubble />
    </LingoNav>
  )
}
