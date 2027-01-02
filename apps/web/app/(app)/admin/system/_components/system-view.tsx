'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import { Button } from '@repo/ui/components/button'

import {
  ScheduleTable,
  ServiceList,
  UpBadge,
} from '@/app/(app)/admin/_components/status'
import { useAdminAction } from '@/app/(app)/admin/_components/use-admin-action'
import { DashboardGrid, EmptyState, Panel } from '@/components/dashboard'
import { reindexPodcastSearch } from '@/lib/lingo-actions'
import { adminSystemQueryOptions } from '@/lib/queries/admin'

/** Services alive, this api's dependencies, and every cron job with its last run. */
export function SystemView() {
  const { data } = useQuery(adminSystemQueryOptions())
  const act = useAdminAction()
  const [reindexing, setReindexing] = useState(false)
  async function reindex() {
    setReindexing(true)
    await act(reindexPodcastSearch(), {
      success: 'Đã dựng lại index tìm podcast',
      error: 'Không dựng lại được index',
    })
    setReindexing(false)
  }
  if (!data) return <EmptyState>Không tải được trạng thái hệ thống.</EmptyState>
  return (
    <DashboardGrid>
      <Panel title="Dịch vụ">
        <ServiceList services={data.services} />
      </Panel>
      <Panel title="Kết nối của api">
        <ul className="flex flex-col divide-y">
          {(
            [
              ['Postgres', data.checks.database],
              ['Redis', data.checks.redis],
            ] as const
          ).map(([label, status]) => (
            <li
              key={label}
              className="flex items-center justify-between gap-2 py-2"
            >
              <span className="font-medium">{label}</span>
              <UpBadge
                up={status === 'up'}
                label={status === 'up' ? 'Kết nối được' : 'Lỗi'}
              />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Tìm trong lời podcast">
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Sau khi nhập podcast bằng <code>content:import</code>, dựng lại
            index (Elasticsearch) để tìm thấy tập mới. Tìm thẻ từ vựng chạy
            thẳng trên Postgres, không cần index.
          </p>
          <Button
            variant="outline"
            disabled={reindexing}
            onClick={() => void reindex()}
          >
            Dựng lại index
          </Button>
        </div>
      </Panel>
      <Panel title="Lịch chạy (cron trong worker)" wide>
        <ScheduleTable rows={data.schedule} />
      </Panel>
    </DashboardGrid>
  )
}
