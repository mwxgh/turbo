import { describe, expect, it } from 'vitest'

import { describeActivity } from './planner-activity'

const entry = (patch: object) => ({
  action: 'UPDATED' as const,
  title: 'Họp',
  before: null,
  after: null,
  ...patch,
})

describe('describeActivity', () => {
  it('names a create and a delete', () => {
    expect(describeActivity(entry({ action: 'CREATED' })).summary).toBe(
      'Đã thêm “Họp”',
    )
    expect(describeActivity(entry({ action: 'DELETED' })).summary).toBe(
      'Đã xoá “Họp”',
    )
  })

  it('lists what an update changed, in words', () => {
    const { summary, details } = describeActivity(
      entry({
        before: { status: 'TODO', date: '2026-11-24', pinned: false },
        after: { status: 'DOING', date: '2026-11-26', pinned: true },
      }),
    )
    expect(summary).toBe('Đã sửa “Họp”')
    expect(details).toEqual([
      'Trạng thái: Cần làm → Đang làm',
      'Ngày: 24/11 → 26/11',
      'Ghim lên thanh bên',
    ])
  })

  it('says when a task leaves or joins the calendar', () => {
    expect(
      describeActivity(
        entry({ before: { date: '2026-11-24' }, after: { date: null } }),
      ).details,
    ).toEqual(['Gỡ khỏi lịch (từ 24/11)'])
    expect(
      describeActivity(
        entry({ before: { date: null }, after: { date: '2026-11-26' } }),
      ).details,
    ).toEqual(['Ngày: chưa lên lịch → 26/11'])
  })
})
