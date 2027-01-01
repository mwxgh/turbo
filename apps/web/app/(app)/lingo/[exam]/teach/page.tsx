import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { teachDashboardQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { BatchesPanel } from './_components/content-panels'
import { TeachOverview } from './_components/teach-overview'

export const dynamic = 'force-dynamic'

export default async function TeachPage({
  params,
}: PageProps<'/lingo/[exam]/teach'>) {
  const { exam } = await params
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(teachDashboardQueryOptions(exam))
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <TeachOverview exam={exam} />
      <BatchesPanel />
    </HydrationBoundary>
  )
}
