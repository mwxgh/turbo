import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { todayKey } from '@/lib/planner'
import {
  plannerDashboardQueryOptions,
  plannerTasksQueryOptions,
} from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { TodayView } from './_components/today-view'

export const dynamic = 'force-dynamic'

/** Planner's Today (docs/product/planner.md). Old `/planner?view=…` links go to the calendar (next.config.js). */
export default async function PlannerPage() {
  const queryClient = getQueryClient()
  const today = todayKey()
  await Promise.all([
    queryClient.prefetchQuery(plannerDashboardQueryOptions()),
    queryClient.prefetchQuery(
      plannerTasksQueryOptions({ from: today, to: today }),
    ),
  ])
  return (
    <main
      className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TodayView />
      </HydrationBoundary>
    </main>
  )
}
