import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { examParam } from '@/lib/lingo'
import { lessonsQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { CourseView } from './_components/course-view'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Bài học' }

export default async function LessonsPage({
  searchParams,
}: PageProps<'/lingo/lessons'>) {
  const exam = examParam((await searchParams).exam)
  const queryClient = getQueryClient()
  const course = await queryClient
    .fetchQuery(lessonsQueryOptions(exam))
    .catch(() => null)
  if (!course) notFound()
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CourseView exam={exam} />
      </HydrationBoundary>
    </main>
  )
}
