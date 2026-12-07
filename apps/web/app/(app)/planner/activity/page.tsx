import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { ACTIVITY_PAGE_SIZE } from '@/lib/planner-activity'
import { plannerActivityQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { ActivityView } from './_components/activity-view'

export const dynamic = 'force-dynamic'

export default async function PlannerActivityPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(
    plannerActivityQueryOptions(ACTIVITY_PAGE_SIZE),
  )
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ActivityView />
      </HydrationBoundary>
    </main>
  )
}
