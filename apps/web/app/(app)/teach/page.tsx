import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { DEFAULT_EXAM } from '@/lib/lingo'
import { teachDashboardQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { BatchesPanel } from './_components/content-panels'
import { TeachOverview } from './_components/teach-overview'

export const dynamic = 'force-dynamic'

export default async function TeachPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(teachDashboardQueryOptions(DEFAULT_EXAM))
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <TeachOverview exam={DEFAULT_EXAM} />
      <BatchesPanel />
    </HydrationBoundary>
  )
}
