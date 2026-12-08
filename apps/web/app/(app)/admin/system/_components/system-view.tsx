'use client'

import { useQuery } from '@tanstack/react-query'

import {
  ScheduleTable,
  ServiceList,
  UpBadge,
} from '@/app/(app)/admin/_components/status'
import { DashboardGrid, EmptyState, Panel } from '@/components/dashboard'
import { adminSystemQueryOptions } from '@/lib/queries/admin'

/** Services alive, this api's dependencies, and every cron job with its last run. */
export function SystemView() {
  const { data } = useQuery(adminSystemQueryOptions())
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
      <Panel title="Lịch chạy (cron trong worker)" wide>
        <ScheduleTable rows={data.schedule} />
      </Panel>
    </DashboardGrid>
  )
}
