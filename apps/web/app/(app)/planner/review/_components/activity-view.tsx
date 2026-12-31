'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { Undo2 } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { formatDateTime } from '@repo/utils'

import { useUndoActivity } from '@/app/(app)/planner/use-planner-mutations'
import { EmptyState, Panel } from '@/components/dashboard'
import { describeActivity } from '@/lib/planner-activity'
import { plannerActivityQueryOptions } from '@/lib/queries/planner'

/** The change log, newest first; every entry can be undone once. */
export function ActivityPanel() {
  const { data, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery(plannerActivityQueryOptions())
  const { mutate: undo, isPending } = useUndoActivity()
  // New entries shift the offsets, so a later page can repeat the end of an earlier one
  const items = [
    ...new Map(
      (data?.pages ?? []).flatMap((page) => page.items).map((e) => [e.id, e]),
    ).values(),
  ]

  return (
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
      {hasNextPage && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            disabled={isFetchingNextPage}
            onClick={() => void fetchNextPage()}
          >
            Xem thêm
          </Button>
        </div>
      )}
    </Panel>
  )
}
