import type { Metadata } from 'next'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { LearnPage } from '@/app/(app)/studio/_components/learn-ui'
import { LibraryView } from '@/app/(app)/studio/_components/library-view'
import { tracksQueryOptions } from '@/lib/queries/studio'
import { getQueryClient } from '@/lib/query-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Thư viện' }

export default async function LibraryPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(tracksQueryOptions())
  return (
    <LearnPage>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <LibraryView />
      </HydrationBoundary>
    </LearnPage>
  )
}
