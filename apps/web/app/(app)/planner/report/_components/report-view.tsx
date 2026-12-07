'use client'

import { useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'
import { ChevronLeft, ChevronRight, Copy, Download } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'

import { DashboardHeader, Panel } from '@/components/dashboard'
import {
  normalizeDay,
  plannerParsers,
  plannerRange,
  shiftDay,
  todayKey,
} from '@/lib/planner'
import { weekReport } from '@/lib/planner-report'
import { plannerTasksQueryOptions } from '@/lib/queries/planner'

/** /planner/report: the Markdown report of one week; copy it or save it as a .md file. */
export function ReportView() {
  const [{ date }, setState] = useQueryStates({ date: plannerParsers.date })
  const day = normalizeDay(date)
  const { data: tasks = [] } = useQuery(
    plannerTasksQueryOptions(plannerRange(day)),
  )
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
        title="Báo cáo tuần"
        description="Tổng kết việc đã xong, đang làm và còn lại trong tuần."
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
      <Panel title="Markdown" wide>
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
