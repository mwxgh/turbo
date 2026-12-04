import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { apiFetch } from '@/lib/api'
import { DEFAULT_EXAM } from '@/lib/lingo'
import { type ExamSummary, dashboardQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { LingoDashboard } from './_components/lingo-dashboard'

export const dynamic = 'force-dynamic'

/** Lingo dashboard of the exam in `?exam=` (an open one), else of the default exam. */
export default async function LingoPage({ searchParams }: PageProps<'/lingo'>) {
  const { exam: asked } = await searchParams
  const exams = await apiFetch<ExamSummary[]>('/lingo/exams', {
    cache: 'no-store',
  })
  const exam =
    exams.find((e) => e.available && e.code === asked)?.code ?? DEFAULT_EXAM
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(dashboardQueryOptions(exam))
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <LingoDashboard exam={exam} exams={exams} />
      </HydrationBoundary>
    </main>
  )
}
