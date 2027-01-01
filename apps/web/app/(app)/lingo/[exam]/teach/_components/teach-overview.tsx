'use client'

import { useQuery } from '@tanstack/react-query'
import { FileStack, ListChecks, TriangleAlert, Users } from 'pulsoicon-react'

import type { LingoContentStatus } from '@repo/types'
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
import { teachHref } from '@/lib/lingo'
import { teachDashboardQueryOptions } from '@/lib/queries/lingo'

const sum = (counts: Record<LingoContentStatus, number>) =>
  Object.values(counts).reduce((a, b) => a + b, 0)

/** Teacher dashboard: what waits for review, what learners see, how much they practise. */
export function TeachOverview({ exam }: { exam: string }) {
  const { data: dash } = useQuery(teachDashboardQueryOptions(exam))
  const header = (
    <DashboardHeader
      title="Khu ra đề"
      description="Soạn câu hỏi, để AI sinh nội dung, duyệt và xuất bản đề cho học viên."
    />
  )
  if (!dash)
    return (
      <>
        {header}
        <p role="status" className="text-muted-foreground">
          Không tải được số liệu khu ra đề. Thử tải lại trang.
        </p>
      </>
    )

  const content = [
    { label: 'Câu hỏi', counts: dash.items, href: teachHref(exam, '/items') },
    { label: 'Đề', counts: dash.tests, href: teachHref(exam, '/tests') },
    {
      label: 'Bài học',
      counts: dash.lessons,
      href: teachHref(exam, '/lessons'),
    },
  ]

  return (
    <>
      {header}

      <StatGrid label="Việc cần làm">
        <StatCard
          icon={ListChecks}
          label="Câu nháp chờ duyệt"
          value={dash.items.DRAFT}
          hint="câu"
          href={teachHref(exam, '/items')}
        />
        <StatCard
          icon={TriangleAlert}
          label="Câu AI tự kiểm thấy sai"
          value={dash.items.NEEDS_REVIEW}
          hint="câu"
          href={teachHref(exam, '/items')}
        />
        <StatCard
          icon={FileStack}
          label="Đề đang mở cho học viên"
          value={dash.tests.PUBLISHED}
          hint={`/ ${sum(dash.tests)} đề`}
          href={teachHref(exam, '/tests')}
        />
        <StatCard
          icon={Users}
          label="Học viên hoạt động"
          value={dash.activeLearners}
          hint={`trong ${ACTIVITY_DAYS} ngày`}
        />
      </StatGrid>

      <DashboardGrid>
        <Panel title="Bài học viên nộp mỗi ngày">
          <ActivityChart data={dash.activity} unit="bài" />
        </Panel>
        <Panel title="Đã xuất bản">
          <div className="flex flex-col gap-2">
            {content.map(({ label, counts, href }) => {
              const total = sum(counts)
              return (
                <ProgressRow
                  key={label}
                  label={label}
                  value={total ? counts.PUBLISHED / total : 0}
                  detail={`${counts.PUBLISHED}/${total}`}
                  href={href}
                />
              )
            })}
          </div>
        </Panel>
      </DashboardGrid>
    </>
  )
}
