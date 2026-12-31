import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { LessonView } from '@/app/(app)/lingo/lessons/_components/lesson-view'
import { examParam } from '@/lib/lingo'
import { lessonQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

export const dynamic = 'force-dynamic'

export default async function LessonPage({
  params,
  searchParams,
}: PageProps<'/lingo/lessons/[id]'>) {
  const { id } = await params
  const exam = examParam((await searchParams).exam)
  const queryClient = getQueryClient()
  const lesson = await queryClient
    .fetchQuery(lessonQueryOptions(exam, id))
    .catch(() => null)
  if (!lesson) notFound()
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <LessonView exam={exam} id={id} />
      </HydrationBoundary>
    </main>
  )
}
