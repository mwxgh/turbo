'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'
import { RotateCcw, Trash2 } from 'pulsoicon-react'

import { Badge } from '@repo/ui/components/badge'
import { Button } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'
import { formatDateTime } from '@repo/utils'

import { useAdminAction } from '@/app/(app)/admin/_components/use-admin-action'
import { useConfirm } from '@/components/confirm-dialog'
import { EmptyState, Panel } from '@/components/dashboard'
import { removeJob, retryJob } from '@/lib/admin-actions'
import {
  JOB_STATES,
  type JobState,
  type QueueJob,
  adminQueueJobsQueryOptions,
  adminQueuesQueryOptions,
} from '@/lib/queries/admin'

export const STATE_LABEL: Record<JobState, string> = {
  waiting: 'Đang chờ',
  active: 'Đang chạy',
  delayed: 'Hẹn giờ / chờ thử lại',
  failed: 'Lỗi',
  completed: 'Xong',
}

const time = (iso: string | null) => (iso ? formatDateTime(iso) : '—')

/** Queues with their counts; pick a queue and a state to see its latest jobs. */
export function QueuesView({ initialQueue }: { initialQueue?: string }) {
  const { data: queues = [] } = useQuery(adminQueuesQueryOptions())
  const [picked, setPicked] = useState(initialQueue)
  const [state, setState] = useState<JobState>('failed')
  const queue = queues.find((q) => q.name === picked) ?? queues[0]

  if (!queue)
    return <EmptyState>Không đọc được hàng đợi nào từ Redis.</EmptyState>

  return (
    <div className="flex flex-col gap-6">
      {queues.length > 1 && (
        <div
          role="group"
          aria-label="Hàng đợi"
          className="flex flex-wrap gap-2"
        >
          {queues.map((q) => (
            <Button
              key={q.name}
              size="sm"
              variant={q.name === queue.name ? 'default' : 'outline'}
              aria-pressed={q.name === queue.name}
              onClick={() => setPicked(q.name)}
            >
              {q.name}
            </Button>
          ))}
        </div>
      )}

      <div
        role="group"
        aria-label={`Trạng thái job của ${queue.name}`}
        className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5"
      >
        {JOB_STATES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === state}
            onClick={() => setState(s)}
            className={cn(
              `flex flex-col gap-1 rounded-xl border bg-card p-4 text-left
              shadow-xs transition-colors outline-none
              hover:border-foreground/20 focus-visible:ring-3
              focus-visible:ring-ring/50`,
              s === state && 'border-foreground/40',
            )}
          >
            <span className="text-sm text-muted-foreground">
              {STATE_LABEL[s]}
            </span>
            <span
              className={cn(
                'text-2xl font-medium tabular-nums',
                s === 'failed' && queue.counts.failed > 0 && 'text-destructive',
              )}
            >
              {queue.counts[s]}
            </span>
          </button>
        ))}
      </div>

      {queue.paused && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          Hàng đợi đang tạm dừng: job được nhận nhưng worker chưa xử lý.
        </p>
      )}

      <Panel title={`${queue.name} · ${STATE_LABEL[state]} (50 job mới nhất)`}>
        <JobList queue={queue.name} state={state} />
      </Panel>
    </div>
  )
}

function JobList({ queue, state }: { queue: string; state: JobState }) {
  const { data: jobs, isPending } = useQuery(
    adminQueueJobsQueryOptions(queue, state),
  )
  const [confirm, confirmDialog] = useConfirm()
  const act = useAdminAction()

  if (isPending) return <EmptyState>Đang tải…</EmptyState>
  if (!jobs?.length) return <EmptyState>Không có job nào.</EmptyState>

  const remove = async (job: QueueJob) => {
    if (
      await confirm({
        title: `Xoá job #${job.id}?`,
        description: 'Job bị xoá khỏi hàng đợi, không chạy nữa.',
        confirm: 'Xoá',
        destructive: true,
      })
    )
      await act(removeJob(queue, job.id), {
        success: 'Đã xoá job',
        error: 'Không xoá được job',
      })
  }

  return (
    <>
      {confirmDialog}
      <ul className="flex flex-col divide-y">
        {jobs.map((job) => (
          <li key={job.id} className="flex flex-col gap-2 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{job.name}</span>
                <Badge variant="outline">#{job.id}</Badge>
                <span className="text-xs text-muted-foreground tabular-nums">
                  tạo {time(job.createdAt)} · chạy {time(job.processedAt)} ·
                  xong {time(job.finishedAt)} · {job.attemptsMade} lần thử
                </span>
              </span>
              <span className="flex gap-1">
                {state === 'failed' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void act(retryJob(queue, job.id), {
                        success: 'Đã đưa job vào hàng đợi lại',
                        error: 'Không thử lại được',
                      })
                    }
                  >
                    <RotateCcw data-icon="inline-start" />
                    Thử lại
                  </Button>
                )}
                {state !== 'active' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Xoá job #${job.id}`}
                    onClick={() => void remove(job)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </span>
            </div>
            {job.failedReason && (
              <p className="text-sm text-destructive">{job.failedReason}</p>
            )}
            <pre
              className="max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs"
            >
              {JSON.stringify(job.data, null, 2)}
            </pre>
          </li>
        ))}
      </ul>
    </>
  )
}
