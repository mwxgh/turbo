import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { DashboardHeader } from '@/components/dashboard'
import { adminQueuesQueryOptions } from '@/lib/queries/admin'
import { getQueryClient } from '@/lib/query-client'

import { QueuesView } from './_components/queues-view'

export const dynamic = 'force-dynamic'

export default async function AdminQueuesPage({
  searchParams,
}: PageProps<'/admin/queues'>) {
  const { queue } = await searchParams
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(adminQueuesQueryOptions())
  return (
    <>
      <DashboardHeader
        title="Hàng đợi"
        description="Job nền (BullMQ) mà api thêm và worker xử lý: số lượng theo trạng thái, job lỗi, thử lại hoặc xoá."
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <QueuesView
          initialQueue={typeof queue === 'string' ? queue : undefined}
        />
      </HydrationBoundary>
    </>
  )
}
