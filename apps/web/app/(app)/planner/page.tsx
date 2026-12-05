import { redirect } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { plannerDashboardQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { OverviewView } from './_components/overview-view'

export const dynamic = 'force-dynamic'

/** Planner dashboard. Old links of the calendar (`/planner?view=…&date=…`) go to /planner/tasks. */
export default async function PlannerPage({
  searchParams,
}: PageProps<'/planner'>) {
  const params = await searchParams
  if ('view' in params || 'date' in params) {
    const query = new URLSearchParams(
      Object.entries(params).flatMap(([key, value]) =>
        [value ?? []].flat().map((v) => [key, v]),
      ),
    )
    redirect(`/planner/tasks?${query}`)
  }

  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(plannerDashboardQueryOptions())
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OverviewView />
      </HydrationBoundary>
    </main>
  )
}
