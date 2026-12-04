import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { createLoader } from 'nuqs/server'

import { journalParsers, plannerListQuery } from '@/lib/planner'
import { plannerJournalQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { JournalView } from './_components/journal-view'

export const dynamic = 'force-dynamic'

const loadJournalState = createLoader(journalParsers)

export default async function PlannerJournalPage({
  searchParams,
}: PageProps<'/planner/journal'>) {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(
    plannerJournalQueryOptions(
      plannerListQuery(await loadJournalState(searchParams)),
    ),
  )
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <JournalView />
      </HydrationBoundary>
    </main>
  )
}
