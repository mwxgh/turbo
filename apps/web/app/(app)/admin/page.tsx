import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { adminDashboardQueryOptions } from '@/lib/queries/admin'
import { getQueryClient } from '@/lib/query-client'

import { AdminOverview } from './_components/admin-overview'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(adminDashboardQueryOptions())
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <AdminOverview />
    </HydrationBoundary>
  )
}
