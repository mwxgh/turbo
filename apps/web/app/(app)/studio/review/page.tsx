import type { Metadata } from 'next'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { LearnPage } from '@/app/(app)/studio/_components/learn-ui'
import { ReviewView } from '@/app/(app)/studio/_components/review-view'
import { reviewQueryOptions } from '@/lib/queries/studio'
import { getQueryClient } from '@/lib/query-client'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Ôn tập' }

export default async function ReviewPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(reviewQueryOptions())
  return (
    <LearnPage className="max-w-3xl">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ReviewView />
      </HydrationBoundary>
    </LearnPage>
  )
}
