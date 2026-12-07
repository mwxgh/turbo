'use client'

import { useState } from 'react'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Undo2 } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { formatDateTime } from '@repo/utils'

import { useUndoActivity } from '@/app/(app)/planner/use-planner-mutations'
import { DashboardHeader, EmptyState, Panel } from '@/components/dashboard'
import { ACTIVITY_PAGE_SIZE, describeActivity } from '@/lib/planner-activity'
import { plannerActivityQueryOptions } from '@/lib/queries/planner'

/** /planner/activity: the change log, newest first; every entry can be undone once. */
export function ActivityView() {
  const [size, setSize] = useState(ACTIVITY_PAGE_SIZE)
  const { data } = useQuery({
    ...plannerActivityQueryOptions(size),
    placeholderData: keepPreviousData,
  })
  const { mutate: undo, isPending } = useUndoActivity()
  const items = data?.items ?? []

  return (
    <>
      <DashboardHeader
        title="Hoạt động"
        description="Mọi thay đổi với việc của bạn. Hoàn tác một thay đổi để trả việc về như cũ."
      />
      <Panel title="Nhật ký thay đổi" wide>
        {items.length === 0 ? (
          <EmptyState>Chưa có thay đổi nào.</EmptyState>
        ) : (
          <ul className="flex flex-col divide-y">
            {items.map((entry) => {
              const { summary, details } = describeActivity(entry)
              return (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className={entry.undoneAt ? 'line-through' : undefined}>
                      {summary}
                    </p>
                    {details.map((line) => (
                      <p key={line} className="text-sm text-muted-foreground">
                        {line}
                      </p>
                    ))}
                    <time
                      dateTime={entry.createdAt}
                      className="text-xs text-muted-foreground tabular-nums"
                    >
                      {formatDateTime(entry.createdAt)}
                      {entry.undoneAt ? ' · đã hoàn tác' : ''}
                    </time>
                  </div>
                  {!entry.undoneAt && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => undo(entry.id)}
                    >
                      <Undo2 /> Hoàn tác
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {data && data.total > items.length && (
          <div className="mt-4 flex justify-center">
            <Button
              variant="outline"
              onClick={() => setSize((n) => n + ACTIVITY_PAGE_SIZE)}
            >
              Xem thêm
            </Button>
          </div>
        )}
      </Panel>
    </>
  )
}
