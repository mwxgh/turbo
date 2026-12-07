import { format } from 'date-fns'

import type { PlannerTask } from '@repo/types'

import { byTime, isOverdue, parseDay, taskDay, weekDays } from './planner'

const short = (key: string) => format(parseDay(key), 'dd/MM')

/** `- [x] Title (T2 24/11, 09:00)` */
function line(task: PlannerTask, mark: 'x' | ' ', note = '') {
  const day = taskDay(task)
  const when = day ? ` (${short(day)})` : ''
  return `- [${mark}] ${task.title}${when}${note}`
}

/**
 * A Markdown report of the week (Monday–Sunday) around `day`: what got done, what is in
 * progress, what is left or late. `tasks` may hold more than the week (the month grid + backlog).
 */
export function weekReport(
  tasks: PlannerTask[],
  day: string,
  today: string,
): string {
  const days = weekDays(day)
  const inWeek = new Set(days)
  const week = tasks
    .filter((task) => inWeek.has(taskDay(task) ?? ''))
    .sort(
      (a, b) =>
        (taskDay(a) ?? '').localeCompare(taskDay(b) ?? '') || byTime(a, b),
    )
  const done = week.filter((task) => task.status === 'DONE')
  const doing = week.filter((task) => task.status === 'DOING')
  // Started before this week (or never scheduled) and still in progress
  const carried = tasks.filter(
    (task) => task.status === 'DOING' && (taskDay(task) ?? '') < days[0]!,
  )
  const left = week.filter((task) => task.status === 'TODO')
  const percent = week.length
    ? Math.round((done.length / week.length) * 100)
    : 0

  const out = [
    `# Báo cáo tuần ${short(days[0]!)} – ${short(days[6]!)}/${format(parseDay(days[6]!), 'yyyy')}`,
    '',
    `Hoàn thành **${done.length}/${week.length}** việc (${percent}%).`,
  ]
  const section = (title: string, rows: string[]) => {
    out.push('', `## ${title}`, '', ...(rows.length ? rows : ['_Không có._']))
  }
  section(
    'Đã hoàn thành',
    done.map((task) => line(task, 'x')),
  )
  section(
    'Đang làm',
    doing.map((task) => line(task, ' ')),
  )
  if (carried.length)
    section(
      'Còn dở từ trước',
      carried.map((task) => line(task, ' ')),
    )
  section(
    'Chưa xong',
    left.map((task) =>
      line(task, ' ', isOverdue(task, today) ? ' — quá hạn' : ''),
    ),
  )
  const backlog = tasks.filter(
    (task) => taskDay(task) === null && task.status !== 'DONE',
  ).length
  out.push('', `Chưa lên lịch: ${backlog} việc.`, '')
  return out.join('\n')
}
