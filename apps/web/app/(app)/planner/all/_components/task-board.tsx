'use client'

import { useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import type { PlannerStatus, PlannerTask } from '@repo/types'

import type { PlannerTaskInput } from '@/app/(app)/planner/actions'
import {
  TaskDialog,
  type TaskDraft,
} from '@/app/(app)/planner/calendar/_components/task-dialog'
import {
  useDeleteTask,
  useMoveTask,
  useTaskActions,
} from '@/app/(app)/planner/use-planner-mutations'
import { useConfirm } from '@/components/confirm-dialog'
import { statusLabel } from '@/lib/planner'
import { plannerBoardQueryOptions } from '@/lib/queries/planner'

import { BoardView } from './board-view'

/** Every open task (and the ones done lately) as a board: drag a card to change its status. */
export function TaskBoard() {
  const { data: tasks = [] } = useQuery(plannerBoardQueryOptions())
  const move = useMoveTask()
  const actions = useTaskActions()
  const remove = useDeleteTask()
  const [confirm, confirmDialog] = useConfirm()
  const [draft, setDraft] = useState<TaskDraft | null>(null)

  const onMove = (id: string, status: PlannerStatus, position: number) =>
    move.mutate({
      id,
      patch: { status, position },
      message:
        tasks.find((task) => task.id === id)?.status === status
          ? 'Đã sắp xếp lại'
          : `Chuyển sang ${statusLabel(status)}`,
    })
  const toggleDone = (task: PlannerTask) => {
    const status = task.status === 'DONE' ? 'TODO' : 'DONE'
    move.mutate({
      id: task.id,
      patch: { status },
      message: status === 'DONE' ? 'Hoàn thành 🎉' : 'Đã mở lại việc',
    })
  }
  const destroy = async (task: PlannerTask) => {
    const ok = await confirm({
      title: 'Xoá việc này?',
      description: `“${task.title}” sẽ bị xoá vĩnh viễn.`,
      confirm: 'Xoá',
      destructive: true,
    })
    if (!ok) return
    setDraft(null)
    remove.mutate(task.id)
  }

  return (
    <>
      <BoardView
        tasks={tasks}
        onCreate={(status) => setDraft({ defaults: { status } })}
        onOpen={(task) => setDraft({ task })}
        onToggleDone={toggleDone}
        onMove={onMove}
      />
      <TaskDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSubmit={(input: PlannerTaskInput, task?: PlannerTask) =>
          task ? actions.update(task.id, input) : actions.create(input)
        }
        onDelete={(task) => void destroy(task)}
      />
      {confirmDialog}
    </>
  )
}
