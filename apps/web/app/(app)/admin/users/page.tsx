import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import {
  loadListTableState,
  toListQuery,
} from '@repo/ui/components/data-table/server'

import { DashboardHeader } from '@/components/dashboard'
import { currentUser } from '@/lib/current-user'
import { adminUsersQueryOptions } from '@/lib/queries/admin'
import { getQueryClient } from '@/lib/query-client'

import { UsersTable } from './_components/users-table'

export const dynamic = 'force-dynamic'

export default async function AdminUsersPage({
  searchParams,
}: PageProps<'/admin/users'>) {
  const user = await currentUser()
  if (!user) notFound()
  const query = toListQuery(await loadListTableState(searchParams))
  const queryClient = getQueryClient()
  await queryClient.prefetchQuery(adminUsersQueryOptions(query))
  return (
    <>
      <DashboardHeader
        title="Người dùng"
        description="Mọi tài khoản: đổi quyền, khoá / mở khoá, đăng xuất khỏi mọi thiết bị."
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <UsersTable currentUserId={user.id} />
      </HydrationBoundary>
    </>
  )
}
