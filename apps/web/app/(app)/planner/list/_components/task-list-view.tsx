'use client'

import { useMemo } from 'react'

import { Copy, Trash2 } from 'pulsoicon-react'

import type { PlannerTask } from '@repo/types'
import { Badge } from '@repo/ui/components/badge'
import {
  DataTable,
  actionsColumn,
  dataTableColumns,
  useListTable,
} from '@repo/ui/components/data-table'

import {
  useDeleteTask,
  useDuplicateTask,
} from '@/app/(app)/planner/use-planner-mutations'
import { useConfirm } from '@/components/confirm-dialog'
import { DashboardHeader } from '@/components/dashboard'
import {
  PRIORITIES,
  isOverdue,
  statusLabel,
  taskDay,
  todayKey,
} from '@/lib/planner'
import { plannerTaskListQueryOptions } from '@/lib/queries/planner'

const col = dataTableColumns<PlannerTask>()

/** /planner/list: all tasks in a server-side table (state in the URL). */
export function TaskListView() {
  const { mutate: duplicate } = useDuplicateTask()
  const { mutate: remove } = useDeleteTask()
  const [confirm, confirmDialog] = useConfirm()

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor('title', {
          header: 'Việc',
          enableSorting: true,
          cell: ({ row }) => (
            <span
              className={
                row.original.status === 'DONE'
                  ? 'text-muted-foreground line-through'
                  : undefined
              }
            >
              {row.original.title}
            </span>
          ),
        }),
        col.accessor('status', {
          header: 'Trạng thái',
          enableSorting: true,
          meta: {
            filterVariant: 'select',
            filterOptions: ['TODO', 'DOING', 'DONE'],
          },
          cell: ({ getValue }) => <Badge>{statusLabel(getValue())}</Badge>,
        }),
        col.accessor('priority', {
          header: 'Ưu tiên',
          enableSorting: true,
          meta: {
            filterVariant: 'select',
            filterOptions: ['LOW', 'MEDIUM', 'HIGH'],
          },
          cell: ({ getValue }) =>
            PRIORITIES.find((p) => p.value === getValue())?.label,
        }),
        col.accessor('date', {
          header: 'Ngày',
          enableSorting: true,
          meta: { filterVariant: 'dateRange' },
          cell: ({ row }) => {
            const day = taskDay(row.original)
            if (!day)
              return (
                <span className="text-muted-foreground">Chưa lên lịch</span>
              )
            const late = isOverdue(row.original, todayKey())
            return (
              <time
                dateTime={day}
                className={
                  late
                    ? 'text-destructive tabular-nums'
                    : 'text-muted-foreground tabular-nums'
                }
              >
                {day.slice(8, 10)}/{day.slice(5, 7)}/{day.slice(0, 4)}
                {late ? ' · quá hạn' : ''}
              </time>
            )
          },
        }),
        actionsColumn<PlannerTask>((task) => [
          {
            label: 'Nhân đôi',
            icon: <Copy />,
            onClick: () => duplicate(task.id),
          },
          {
            label: 'Xoá',
            icon: <Trash2 />,
            variant: 'destructive',
            onClick: () =>
              void confirm({
                title: 'Xoá việc này?',
                description: `“${task.title}” sẽ bị xoá vĩnh viễn.`,
                confirm: 'Xoá',
                destructive: true,
              }).then((ok) => ok && remove(task.id)),
          },
        ]),
      ]),
    [confirm, duplicate, remove],
  )

  const list = useListTable({
    columns,
    listQuery: plannerTaskListQueryOptions,
    getRowId: (task) => task.id,
  })

  return (
    <>
      <DashboardHeader
        title="Danh sách việc"
        description="Tất cả việc của bạn: tìm, sắp xếp và lọc theo trạng thái, ưu tiên, ngày."
      />
      <DataTable
        list={list}
        searchPlaceholder="Tìm theo tên hoặc ghi chú…"
        emptyMessage="Chưa có việc nào"
      />
      {confirmDialog}
    </>
  )
}
