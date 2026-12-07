import { describe, expect, it } from 'vitest'

import type { PlannerTask } from '@repo/types'

import { weekReport } from './planner-report'

const task = (title: string, patch: Partial<PlannerTask>) =>
  ({
    id: title,
    title,
    status: 'TODO',
    date: null,
    startMinute: null,
    position: 1,
    ...patch,
  }) as PlannerTask
const at = (day: string) => `${day}T00:00:00.000Z`

describe('weekReport', () => {
  const tasks = [
    task('Viết spec', { status: 'DONE', date: at('2026-11-24') }),
    task('Review PR', { status: 'DOING', date: at('2026-11-25') }),
    task('Gửi báo giá', { date: at('2026-11-23') }),
    task('Tuần sau', { date: at('2026-12-02') }),
    task('Đang làm tuần trước', { status: 'DOING', date: at('2026-11-18') }),
    task('Ý tưởng', {}),
  ]

  it('groups the week into done, doing and left, and leaves out other weeks', () => {
    const report = weekReport(tasks, '2026-11-26', '2026-11-26')
    expect(report).toContain('# Báo cáo tuần 23/11 – 29/11/2026')
    expect(report).toContain('Hoàn thành **1/3** việc (33%).')
    expect(report).toContain('- [x] Viết spec (24/11)')
    expect(report).toContain('- [ ] Review PR (25/11)')
    expect(report).toContain('- [ ] Gửi báo giá (23/11) — quá hạn')
    expect(report).not.toContain('Tuần sau')
    expect(report).toContain(
      '## Còn dở từ trước\n\n- [ ] Đang làm tuần trước (18/11)',
    )
    expect(report).toContain('Chưa lên lịch: 1 việc.')
  })

  it('says so when a section is empty', () => {
    const report = weekReport([], '2026-11-26', '2026-11-26')
    expect(report).toContain('Hoàn thành **0/0** việc (0%).')
    expect(report.match(/_Không có\._/g)).toHaveLength(3)
  })
})
