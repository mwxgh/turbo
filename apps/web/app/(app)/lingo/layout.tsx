import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import { apiFetch } from '@/lib/api'
import { appById } from '@/lib/apps'
import { currentUser } from '@/lib/current-user'
import { LAST_COURSE_COOKIE } from '@/lib/lingo'
import type { ExamSummary } from '@/lib/queries/lingo'

import { LingoNav } from './_components/lingo-nav'
import { TutorBubble } from './_components/tutor-bubble'

export const metadata: Metadata = { title: appById('lingo').name }

export default async function LingoLayout({ children }: LayoutProps<'/lingo'>) {
  const [user, exams, store] = await Promise.all([
    currentUser(),
    apiFetch<ExamSummary[]>('/lingo/exams', { cache: 'no-store' }),
    cookies(),
  ])
  return (
    <LingoNav
      user={user}
      exams={exams}
      last={store.get(LAST_COURSE_COOKIE)?.value}
    >
      {children}
      <TutorBubble />
    </LingoNav>
  )
}
