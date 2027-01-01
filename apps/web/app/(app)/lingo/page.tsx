import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { apiFetch } from '@/lib/api'
import { currentUser } from '@/lib/current-user'
import { LAST_COURSE_COOKIE, findLanguage } from '@/lib/lingo'
import { type ExamSummary, dashboardQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { CoursePicker, LanguagePicker } from './_components/course-picker'
import { LingoDashboard } from './_components/lingo-dashboard'

export const dynamic = 'force-dynamic'

/** Pick a language, then a course (`?lang=`), then the dashboard of that course (`?exam=`) (ADR 0044). */
export default async function LingoPage({ searchParams }: PageProps<'/lingo'>) {
  const { exam: asked, lang } = await searchParams
  const exams = await apiFetch<ExamSummary[]>('/lingo/exams', {
    cache: 'no-store',
  })
  const open = (code: unknown) =>
    exams.find((e) => e.available && e.code === code)

  if (asked !== undefined) {
    const exam = open(asked)
    // Unknown or not open yet: choose again (the menu follows the URL, so it must be clean)
    if (!exam) redirect('/lingo')
    const queryClient = getQueryClient()
    await queryClient.prefetchQuery(dashboardQueryOptions(exam.code))
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
        <HydrationBoundary state={dehydrate(queryClient)}>
          <LingoDashboard exam={exam.code} name={exam.name} />
        </HydrationBoundary>
      </main>
    )
  }

  const language = findLanguage(lang)
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      {language ? (
        <CoursePicker
          language={language}
          exams={exams}
          admin={(await currentUser())?.role === 'ADMIN'}
        />
      ) : (
        <LanguagePicker
          exams={exams}
          last={open((await cookies()).get(LAST_COURSE_COOKIE)?.value)}
        />
      )}
    </main>
  )
}
