import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { dashboardQueryOptions } from '@/lib/queries/studio'
import { getQueryClient } from '@/lib/query-client'

import { LearnPage } from './_components/learn-ui'
import { OverviewView } from './_components/overview-view'

export const dynamic = 'force-dynamic'

export default async function StudioPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(dashboardQueryOptions())
  return (
    <LearnPage>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OverviewView />
      </HydrationBoundary>
    </LearnPage>
  )
}
