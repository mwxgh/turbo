import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { examParam } from '@/lib/lingo'
import { podcastsQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { PodcastList } from './_components/podcast-list'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Podcast' }

export default async function PodcastsPage({
  searchParams,
}: PageProps<'/lingo/podcasts'>) {
  const exam = examParam((await searchParams).exam)
  const queryClient = getQueryClient()
  const podcasts = await queryClient
    .fetchQuery(podcastsQueryOptions(exam))
    .catch(() => null)
  if (!podcasts) notFound()
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PodcastList exam={exam} />
      </HydrationBoundary>
    </main>
  )
}
