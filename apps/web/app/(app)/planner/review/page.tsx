import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { createLoader } from 'nuqs/server'

import { normalizeDay, plannerParsers, plannerRange } from '@/lib/planner'
import {
  plannerActivityQueryOptions,
  plannerDashboardQueryOptions,
  plannerTasksQueryOptions,
} from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { ActivityPanel } from './_components/activity-view'
import { ReportView } from './_components/report-view'

export const dynamic = 'force-dynamic'

const loadState = createLoader({ date: plannerParsers.date })

/** The week in review: report, tasks done per day, and the change log with undo. */
export default async function PlannerReviewPage({
  searchParams,
}: PageProps<'/planner/review'>) {
  const { date } = await loadState(searchParams)
  const queryClient = getQueryClient()
  await Promise.all([
    queryClient.prefetchQuery(
      plannerTasksQueryOptions(plannerRange(normalizeDay(date))),
    ),
    queryClient.prefetchQuery(plannerDashboardQueryOptions()),
    queryClient.prefetchInfiniteQuery(plannerActivityQueryOptions()),
  ])
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ReportView />
        <ActivityPanel />
      </HydrationBoundary>
    </main>
  )
}
