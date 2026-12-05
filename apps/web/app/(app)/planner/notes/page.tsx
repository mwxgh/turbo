import { HydrationBoundary, dehydrate } from '@tanstack/react-query'
import { createLoader } from 'nuqs/server'

import { notesParsers, plannerListQuery } from '@/lib/planner'
import { plannerNotesQueryOptions } from '@/lib/queries/planner'
import { getQueryClient } from '@/lib/query-client'

import { NotesView } from './_components/notes-view'

export const dynamic = 'force-dynamic'

const loadNotesState = createLoader(notesParsers)

export default async function PlannerNotesPage({
  searchParams,
}: PageProps<'/planner/notes'>) {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(
    plannerNotesQueryOptions(
      plannerListQuery(await loadNotesState(searchParams)),
    ),
  )
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8
        sm:py-10"
    >
      <HydrationBoundary state={dehydrate(queryClient)}>
        <NotesView />
      </HydrationBoundary>
    </main>
  )
}
