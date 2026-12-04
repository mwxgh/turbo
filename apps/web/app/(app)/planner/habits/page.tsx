import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { plannerHabitsQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { HabitsView } from './_components/habits-view'

export const dynamic = 'force-dynamic'

export default async function PlannerHabitsPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(plannerHabitsQueryOptions())
  return (
    <main
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <HabitsView />
      </HydrationBoundary>
    </main>
  )
}
