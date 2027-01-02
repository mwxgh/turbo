import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { examParam } from '@/lib/lingo'
import {
  podcastSeriesQueryOptions,
  podcastsQueryOptions,
} from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { PodcastList, SeriesList } from './_components/podcast-list'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Podcast' }

/** The course's podcast series, or the episodes of one (`?series=`); a single series shows its episodes directly. */
export default async function PodcastsPage({
  searchParams,
}: PageProps<'/lingo/podcasts'>) {
  const params = await searchParams
  const exam = examParam(params.exam)
  const queryClient = getQueryClient()
  let series = typeof params.series === 'string' ? params.series : undefined
  if (series === undefined) {
    const all = await queryClient
      .fetchQuery(podcastSeriesQueryOptions(exam))
      .catch(() => null)
    if (!all) notFound()
    if (all.length > 1)
      return (
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
          <HydrationBoundary state={dehydrate(queryClient)}>
            <SeriesList exam={exam} />
          </HydrationBoundary>
        </main>
      )
    series = all[0]?.name
  }
  const podcasts = await queryClient
    .fetchQuery(podcastsQueryOptions(exam, series))
    .catch(() => null)
  if (!podcasts) notFound()
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <PodcastList exam={exam} series={series} />
      </HydrationBoundary>
    </main>
  )
}
