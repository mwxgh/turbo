import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { DashboardHeader } from '@/components/dashboard'
import { adminSystemQueryOptions } from '@/lib/queries/admin'
import { getQueryClient } from '@/lib/query-client'

import { SystemView } from './_components/system-view'

export const dynamic = 'force-dynamic'

export default async function AdminSystemPage() {
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(adminSystemQueryOptions())
  return (
    <>
      <DashboardHeader
        title="Lịch chạy & hệ thống"
        description="Dịch vụ nào đang chạy (heartbeat mỗi 10 giây), kết nối của api và các cron job với lần chạy gần nhất."
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <SystemView />
      </HydrationBoundary>
    </>
  )
}
