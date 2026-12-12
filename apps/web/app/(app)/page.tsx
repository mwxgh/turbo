import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { createLoader } from 'nuqs/server'

import {
  newsArticleQueryOptions,
  newsParsers,
  newsQueryOptions,
  newsTopicsQueryOptions,
  vnexpressQueryOptions,
} from '@/lib/queries/news'
import { plannerAgendaQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { NewsCard } from './_components/news-card'
import { VnExpressCard } from './_components/vnexpress-card'

/** Home: tech news (DEV.to, then VnExpress). The apps and "Buy me a coffee" are in the top bar (ADR 0042). */
const loadNewsState = createLoader(newsParsers)

export default async function Home({ searchParams }: PageProps<'/'>) {
  const queryClient = getQueryClient()
  const { tag, article } = await loadNewsState(searchParams)
  await Promise.all([
    queryClient.prefetchQuery(plannerAgendaQueryOptions()),
    queryClient.prefetchQuery(newsQueryOptions(tag)),
    queryClient.prefetchQuery(newsTopicsQueryOptions()),
    queryClient.prefetchQuery(vnexpressQueryOptions()),
    article && queryClient.prefetchQuery(newsArticleQueryOptions(article)),
  ])

  return (
    <main
      className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10
        sm:py-14"
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          Where to grow today
        </h1>
        <p className="text-muted-foreground">
          1% better every day. Pick an app from the top bar, or start with
          today&apos;s tech news.
        </p>
      </div>

      <HydrationBoundary state={dehydrate(queryClient)}>
        <NewsCard />
        <VnExpressCard />
      </HydrationBoundary>
    </main>
  )
}
