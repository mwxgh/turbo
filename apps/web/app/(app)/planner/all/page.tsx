import Link from 'next/link'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import {
  loadListTableState,
  toListQuery,
} from '@repo/ui/components/data-table/server'
import { cn } from '@repo/ui/lib/utils'

import { DashboardHeader } from '@/components/dashboard'
import {
  plannerBoardQueryOptions,
  plannerTaskListQueryOptions,
} from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { TaskBoard } from './_components/task-board'
import { TaskListView } from './_components/task-list-view'

export const dynamic = 'force-dynamic'

const VIEWS = [
  { value: 'board', label: 'Bảng', href: '/planner/all' },
  { value: 'list', label: 'Danh sách', href: '/planner/all?view=list' },
] as const

/** Every task: a board to drag between statuses (default), or a table to search and filter. */
export default async function PlannerAllPage({
  searchParams,
}: PageProps<'/planner/all'>) {
  const params = await searchParams
  const view = params.view === 'list' ? 'list' : 'board'
  const queryClient = getQueryClient()
  await (view === 'list'
    ? queryClient.prefetchQuery(
        plannerTaskListQueryOptions(
          toListQuery(await loadListTableState(Promise.resolve(params))),
        ),
      )
    : queryClient.prefetchQuery(plannerBoardQueryOptions()))

  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <DashboardHeader
        title="Tất cả việc"
        description={
          view === 'board'
            ? 'Kéo thẻ sang cột khác để đổi trạng thái. Việc đã xong hiện trong 14 ngày.'
            : 'Tìm, sắp xếp và lọc mọi việc theo trạng thái, ưu tiên, ngày.'
        }
      >
        <nav
          aria-label="Kiểu xem"
          className="flex items-center rounded-xl border bg-muted/60 p-0.5"
        >
          {VIEWS.map((item) => (
            <Link
              key={item.value}
              href={item.href}
              aria-current={view === item.value ? 'page' : undefined}
              className={cn(
                'rounded-lg px-3 py-1.5 text-sm font-medium transition-all',
                view === item.value
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </DashboardHeader>
      <HydrationBoundary state={dehydrate(queryClient)}>
        {view === 'board' ? <TaskBoard /> : <TaskListView />}
      </HydrationBoundary>
    </main>
  )
}
