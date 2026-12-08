'use client'

import { useQuery } from '@tanstack/react-query'
import { Layers, Lock, UserPlus, Users } from 'pulsoicon-react'

import { ACTIVITY_DAYS } from '@repo/utils'

import {
  ActivityChart,
  DashboardGrid,
  DashboardHeader,
  Panel,
  ProgressRow,
  StatCard,
  StatGrid,
} from '@/components/dashboard'
import { adminDashboardQueryOptions } from '@/lib/queries/admin'

import { ScheduleTable, ServiceList } from './status'

/** Admin overview: accounts, background work, services (ADR 0037, 0041). */
export function AdminOverview() {
  const { data: dash } = useQuery(adminDashboardQueryOptions())
  const header = (
    <DashboardHeader
      title="Quản trị"
      description="Tài khoản, hàng đợi, lịch chạy và các dịch vụ của toàn bộ hệ thống."
    />
  )
  if (!dash)
    return (
      <>
        {header}
        <p role="status" className="text-muted-foreground">
          Không tải được số liệu quản trị. Thử tải lại trang.
        </p>
      </>
    )

  const failed = dash.queues.reduce((n, q) => n + q.counts.failed, 0)
  const waiting = dash.queues.reduce(
    (n, q) => n + q.counts.waiting + q.counts.delayed,
    0,
  )
  const { users } = dash

  return (
    <>
      {header}

      <StatGrid label="Số liệu chính">
        <StatCard
          icon={Users}
          label="Tài khoản"
          value={users.total}
          hint={`${users.admins} admin`}
          href="/admin/users"
        />
        <StatCard
          icon={UserPlus}
          label="Đăng ký 7 ngày qua"
          value={users.newThisWeek}
          hint={`${users.activeToday} hoạt động hôm nay`}
        />
        <StatCard
          icon={Lock}
          label="Tài khoản bị khoá"
          value={users.disabled}
          href="/admin/users"
        />
        <StatCard
          icon={Layers}
          label="Job lỗi"
          value={failed}
          hint={`${waiting} đang chờ`}
          href="/admin/queues"
        />
      </StatGrid>

      <DashboardGrid>
        <Panel title={`Đăng ký mới (${ACTIVITY_DAYS} ngày)`}>
          <ActivityChart data={dash.signups} unit="tài khoản" />
        </Panel>
        <Panel
          title="Dịch vụ"
          action={{ href: '/admin/system', label: 'Chi tiết' }}
        >
          <ServiceList services={dash.services} />
        </Panel>
        <Panel
          title="Hàng đợi"
          action={{ href: '/admin/queues', label: 'Xem job' }}
        >
          <div className="flex flex-col gap-2">
            {dash.queues.map((queue) => {
              const done = queue.counts.completed
              const total = done + queue.counts.failed
              return (
                <ProgressRow
                  key={queue.name}
                  label={queue.name}
                  value={total ? done / total : 1}
                  detail={`${queue.counts.failed} lỗi · ${queue.counts.waiting} chờ`}
                  href={`/admin/queues?queue=${queue.name}`}
                />
              )
            })}
          </div>
        </Panel>
        <Panel
          title="Lịch chạy"
          action={{ href: '/admin/system', label: 'Chi tiết' }}
        >
          <ScheduleTable rows={dash.schedule} />
        </Panel>
      </DashboardGrid>
    </>
  )
}
