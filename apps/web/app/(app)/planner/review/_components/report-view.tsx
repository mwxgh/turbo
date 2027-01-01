'use client'

import { useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'
import { ChevronLeft, ChevronRight, Copy, Download } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'

import { ActivityChart, DashboardHeader, Panel } from '@/components/dashboard'
import {
  normalizeDay,
  plannerParsers,
  plannerRange,
  shiftDay,
  todayKey,
} from '@/lib/planner'
import { weekReport } from '@/lib/planner-report'
import {
  plannerDashboardQueryOptions,
  plannerTasksQueryOptions,
} from '@/lib/queries/planner'

/** The week in review: its Markdown report (copy it or save it as .md) and tasks done per day. */
export function ReportView() {
  const [{ date }, setState] = useQueryStates({ date: plannerParsers.date })
  const day = normalizeDay(date)
  const { data: tasks = [] } = useQuery(
    plannerTasksQueryOptions(plannerRange(day)),
  )
  const { data: dash } = useQuery(plannerDashboardQueryOptions())
  const markdown = weekReport(tasks, day, todayKey())

  async function copy() {
    await navigator.clipboard.writeText(markdown)
    toast.success('Đã sao chép báo cáo')
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([markdown], { type: 'text/markdown;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `bao-cao-tuan-${day}.md`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <DashboardHeader
        title="Nhìn lại tuần"
        description="Đã xong, đang làm, còn dở: đọc lại trước khi lên kế hoạch tuần sau."
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Tuần trước"
            onClick={() => void setState({ date: shiftDay(day, 'week', -1) })}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Tuần sau"
            onClick={() => void setState({ date: shiftDay(day, 'week', 1) })}
          >
            <ChevronRight />
          </Button>
        </div>
      </DashboardHeader>
      {dash && (
        <Panel title="Việc xong mỗi ngày" wide>
          <ActivityChart data={dash.activity} unit="việc" />
        </Panel>
      )}
      <Panel title="Báo cáo tuần" wide>
        <pre
          className="max-h-[60vh] overflow-auto text-sm whitespace-pre-wrap"
          data-testid="planner-report"
        >
          {markdown}
        </pre>
        <div className="mt-4 flex gap-2">
          <Button variant="outline" onClick={() => void copy()}>
            <Copy /> Sao chép
          </Button>
          <Button variant="outline" onClick={download}>
            <Download /> Tải .md
          </Button>
        </div>
      </Panel>
    </>
  )
}
