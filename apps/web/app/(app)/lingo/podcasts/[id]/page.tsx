import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { PodcastPlayer } from '@/app/(app)/lingo/podcasts/_components/podcast-player'
import { examParam } from '@/lib/lingo'
import { podcastQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

export const dynamic = 'force-dynamic'

export default async function PodcastPage({
  params,
  searchParams,
}: PageProps<'/lingo/podcasts/[id]'>) {
  const { id } = await params
  const query = await searchParams
  const exam = examParam(query.exam)
  const startAt = Number(query.t) || undefined
  const queryClient = getQueryClient()
  const podcast = await queryClient
    .fetchQuery(podcastQueryOptions(exam, id))
    .catch(() => null)
  if (!podcast) notFound()
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PodcastPlayer exam={exam} id={id} startAt={startAt} />
      </HydrationBoundary>
    </main>
  )
}
