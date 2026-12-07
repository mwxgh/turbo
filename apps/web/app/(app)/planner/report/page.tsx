import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { createLoader } from 'nuqs/server'

import { normalizeDay, plannerParsers, plannerRange } from '@/lib/planner'
import { plannerTasksQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { ReportView } from './_components/report-view'

export const dynamic = 'force-dynamic'

const loadState = createLoader({ date: plannerParsers.date })

export default async function PlannerReportPage({
  searchParams,
}: PageProps<'/planner/report'>) {
  const { date } = await loadState(searchParams)
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(
    plannerTasksQueryOptions(plannerRange(normalizeDay(date))),
  )
  return (
    <main
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ReportView />
      </HydrationBoundary>
    </main>
  )
}
