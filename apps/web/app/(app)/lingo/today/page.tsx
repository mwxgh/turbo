import { notFound } from 'next/navigation'

import { HydrationBoundary, dehydrate } from '@tanstack/react-query'

import { dailyQueryOptions } from '@/lib/queries/lingo'
import { getQueryClient } from '@/lib/query-client'

import { DailySession } from './_components/daily-session'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Buổi học hôm nay' }

export default async function TodayPage({
  searchParams,
}: PageProps<'/lingo/today'>) {
  const { exam } = await searchParams
  if (typeof exam !== 'string') notFound()
  const queryClient = getQueryClient()
  // 404 of the api: unknown course, or an exam (no daily session)
  const plan = await queryClient
    .fetchQuery(dailyQueryOptions(exam))
    .catch(() => null)
  if (!plan) notFound()
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <DailySession exam={exam} />
      </HydrationBoundary>
    </main>
  )
}
