import { addDays } from 'date-fns'

import type { PlannerTaskInput } from '@/app/(app)/planner/actions'

import { dayKey, parseDay } from './planner'

interface TemplateTask {
  title: string
  /** Days after the day you start it (0 = that day) */
  day: number
  startMinute?: number
  durationMinutes?: number
  priority?: PlannerTaskInput['priority']
  color?: string
}

export interface PlannerTemplate {
  id: string
  name: string
  description: string
  /** What to do next, in order (shown on the card, like a short tutorial). */
  steps: string[]
  tasks: TemplateTask[]
}

/** Ready-made plans: one click puts the tasks on the calendar. Not learning content (ADR 0032). */
export const TEMPLATES: PlannerTemplate[] = [
  {
    id: 'work-week',
    name: 'Tuần làm việc',
    description:
      'Lên kế hoạch đầu tuần, giờ tập trung mỗi ngày, tổng kết cuối tuần.',
    steps: [
      'Bấm “Dùng mẫu” để thêm các việc vào lịch từ hôm nay.',
      'Kéo việc sang ngày khác trong chế độ Tuần nếu lịch của bạn khác.',
      'Cuối tuần mở Báo cáo để xem bạn xong được bao nhiêu.',
    ],
    tasks: [
      {
        title: 'Lên kế hoạch tuần',
        day: 0,
        startMinute: 540,
        durationMinutes: 30,
        priority: 'HIGH',
        color: 'sky',
      },
      {
        title: 'Giờ tập trung: việc quan trọng nhất',
        day: 1,
        startMinute: 600,
        durationMinutes: 120,
        color: 'violet',
      },
      {
        title: 'Giờ tập trung: việc quan trọng nhất',
        day: 2,
        startMinute: 600,
        durationMinutes: 120,
        color: 'violet',
      },
      {
        title: 'Dọn hộp thư và việc tồn',
        day: 3,
        startMinute: 1020,
        durationMinutes: 45,
        color: 'slate',
      },
      {
        title: 'Tổng kết tuần',
        day: 4,
        startMinute: 960,
        durationMinutes: 30,
        priority: 'HIGH',
        color: 'emerald',
      },
    ],
  },
  {
    id: 'sprint',
    name: 'Sprint 2 tuần',
    description: 'Planning, review giữa kỳ, demo và retro cho một sprint.',
    steps: [
      'Bấm “Dùng mẫu”: các buổi họp được xếp theo 2 tuần từ hôm nay.',
      'Mở Kanban để kéo việc qua Đang làm / Hoàn thành khi làm.',
      'Dùng ô nhập nhanh để thêm việc của sprint: “fix login 2 tiếng !cao”.',
    ],
    tasks: [
      {
        title: 'Sprint planning',
        day: 0,
        startMinute: 540,
        durationMinutes: 90,
        priority: 'HIGH',
        color: 'sky',
      },
      {
        title: 'Review giữa sprint',
        day: 6,
        startMinute: 600,
        durationMinutes: 45,
        color: 'amber',
      },
      {
        title: 'Demo sprint',
        day: 11,
        startMinute: 930,
        durationMinutes: 60,
        priority: 'HIGH',
        color: 'emerald',
      },
      {
        title: 'Retro',
        day: 11,
        startMinute: 1020,
        durationMinutes: 45,
        color: 'rose',
      },
    ],
  },
  {
    id: 'exam-week',
    name: 'Ôn thi 7 ngày',
    description: 'Mỗi ngày một buổi ôn, ngày cuối thi thử và rà lỗi sai.',
    steps: [
      'Bấm “Dùng mẫu”: 7 buổi ôn được xếp từ hôm nay.',
      'Sửa tên từng buổi thành chương hoặc môn của bạn.',
      'Đánh dấu hoàn thành mỗi buổi: thẻ “Hôm nay” trong Tổng quan cho bạn thấy tiến độ.',
    ],
    tasks: [
      ...Array.from({ length: 6 }, (_, i) => ({
        title: `Ôn phần ${i + 1}`,
        day: i,
        startMinute: 1140,
        durationMinutes: 90,
        color: 'sky',
      })),
      {
        title: 'Thi thử và rà lỗi sai',
        day: 6,
        startMinute: 540,
        durationMinutes: 150,
        priority: 'HIGH' as const,
        color: 'rose',
      },
    ],
  },
]

/** The tasks of a template as create inputs, dated from `start` (`yyyy-MM-dd`). */
export function templateTasks(
  template: PlannerTemplate,
  start: string,
): PlannerTaskInput[] {
  const first = parseDay(start)
  return template.tasks.map(({ day, ...task }) => ({
    ...task,
    date: dayKey(addDays(first, day)),
  }))
}
