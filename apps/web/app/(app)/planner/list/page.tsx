import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import {
  loadListTableState,
  toListQuery,
} from '@repo/ui/components/data-table/server'

import { plannerTaskListQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { TaskListView } from './_components/task-list-view'

export const dynamic = 'force-dynamic'

/** Every task as a table: search, sort, filter by status / priority / date, pages. */
export default async function PlannerListPage({
  searchParams,
}: PageProps<'/planner/list'>) {
  const query = toListQuery(await loadListTableState(searchParams))
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(plannerTaskListQueryOptions(query))
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <TaskListView />
      </HydrationBoundary>
    </main>
  )
}
