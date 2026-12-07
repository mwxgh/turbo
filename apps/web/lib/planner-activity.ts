import type { PlannerActivity } from '@repo/types'

import { PRIORITIES, formatMinute, statusLabel } from './planner'

type Values = Record<string, unknown>

const dayLabel = (value: unknown) =>
  typeof value === 'string'
    ? `${value.slice(8, 10)}/${value.slice(5, 7)}`
    : null

/** One changed field in words: "Trạng thái: Cần làm → Đang làm". */
function change(field: string, before: unknown, after: unknown): string | null {
  switch (field) {
    case 'status':
      return `Trạng thái: ${statusLabel(before as never)} → ${statusLabel(after as never)}`
    case 'priority': {
      const name = (value: unknown) =>
        PRIORITIES.find((p) => p.value === value)?.label ?? String(value)
      return `Ưu tiên: ${name(before)} → ${name(after)}`
    }
    case 'date':
      return after
        ? `Ngày: ${dayLabel(before) ?? 'chưa lên lịch'} → ${dayLabel(after)}`
        : `Gỡ khỏi lịch (từ ${dayLabel(before)})`
    case 'startMinute':
      return after === null || after === undefined
        ? 'Bỏ giờ (cả ngày)'
        : `Giờ: ${typeof before === 'number' ? formatMinute(before) : 'cả ngày'} → ${formatMinute(after as number)}`
    case 'durationMinutes':
      return `Thời lượng: ${String(before)} → ${String(after)} phút`
    case 'title':
      return `Đổi tên: “${String(before)}” → “${String(after)}”`
    case 'note':
      return 'Sửa ghi chú'
    case 'color':
      return 'Đổi màu'
    case 'pinned':
      return after ? 'Ghim lên thanh bên' : 'Bỏ ghim'
    default:
      return null
  }
}

/** A line for the log: what happened, and for an update what changed. */
export function describeActivity(
  entry: Pick<PlannerActivity, 'action' | 'title' | 'before' | 'after'>,
): { summary: string; details: string[] } {
  if (entry.action === 'CREATED')
    return { summary: `Đã thêm “${entry.title}”`, details: [] }
  if (entry.action === 'DELETED')
    return { summary: `Đã xoá “${entry.title}”`, details: [] }
  const before = (entry.before ?? {}) as Values
  const after = (entry.after ?? {}) as Values
  const details = Object.keys(after)
    .map((field) => change(field, before[field], after[field]))
    .filter((line): line is string => line !== null)
  return { summary: `Đã sửa “${entry.title}”`, details }
}

/** Entries per page of the log; "Xem thêm" asks for another page's worth. */
export const ACTIVITY_PAGE_SIZE = 30
