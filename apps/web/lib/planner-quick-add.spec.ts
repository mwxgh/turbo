import { describe, expect, it } from 'vitest'

import { parseQuickAdd } from './planner-quick-add'

// Tuesday 24 November 2026
const TODAY = '2026-11-24'
const parse = (text: string) => parseQuickAdd(text, TODAY)

describe('parseQuickAdd', () => {
  it('leaves a plain title in the backlog', () => {
    expect(parse('Mua sữa')).toMatchObject({
      title: 'Mua sữa',
      date: null,
      startMinute: null,
      parts: [],
    })
  })

  it('reads a repeat, starting today when no day is said', () => {
    expect(parse('chạy bộ mỗi ngày 6h sáng')).toMatchObject({
      title: 'chạy bộ',
      repeat: 'DAILY',
      date: '2026-11-24',
      startMinute: 360,
      parts: ['Hằng ngày', '06:00', 'Hôm nay'],
    })
    expect(parse('họp nhóm hằng tuần thứ 6')).toMatchObject({
      title: 'họp nhóm',
      repeat: 'WEEKLY',
      date: '2026-11-27',
    })
    expect(parse('đóng tiền nhà hàng tháng').repeat).toBe('MONTHLY')
    expect(parse('standup thứ 2-6 9h')).toMatchObject({
      title: 'standup',
      repeat: 'WEEKDAYS',
    })
    expect(parse('Mua sữa').repeat).toBeUndefined()
  })

  it('reads the day words', () => {
    expect(parse('nộp báo cáo hôm nay').date).toBe('2026-11-24')
    expect(parse('nộp báo cáo mai').date).toBe('2026-11-25')
    expect(parse('nộp báo cáo ngày mai').title).toBe('nộp báo cáo')
    expect(parse('đi khám ngày kia').date).toBe('2026-11-26')
  })

  it('reads a weekday as its next turn, today included', () => {
    expect(parse('họp thứ sáu').date).toBe('2026-11-27')
    expect(parse('họp thứ ba').date).toBe('2026-11-24')
    expect(parse('họp thứ 2').date).toBe('2026-11-30')
    expect(parse('đá bóng chủ nhật').date).toBe('2026-11-29')
    expect(parse('đá bóng CN').title).toBe('đá bóng')
  })

  it('reads d/M and d/M/yyyy, and rolls a past day to next year', () => {
    expect(parse('sinh nhật 5/12').date).toBe('2026-12-05')
    expect(parse('hết hạn 5/1').date).toBe('2027-01-05')
    expect(parse('deadline 1/3/2027').date).toBe('2027-03-01')
    expect(parse('lạ 31/2')).toMatchObject({ date: null, title: 'lạ 31/2' })
  })

  it('reads the time of day', () => {
    expect(parse('họp nhóm 9h mai')).toMatchObject({
      title: 'họp nhóm',
      date: '2026-11-25',
      startMinute: 540,
    })
    expect(parse('gọi mẹ lúc 14:30').startMinute).toBe(870)
    expect(parse('ăn tối 7h30 tối').startMinute).toBe(19 * 60 + 30)
    expect(parse('chạy bộ 6 giờ sáng').startMinute).toBe(360)
    expect(parse('họp 3h chiều').startMinute).toBe(15 * 60)
    expect(parse('lúc 25h').startMinute).toBeNull()
  })

  it('reads a length and a priority', () => {
    expect(parse('học tiếng Anh 45 phút')).toMatchObject({
      title: 'học tiếng Anh',
      durationMinutes: 45,
    })
    expect(parse('làm slide 2 tiếng !cao')).toMatchObject({
      title: 'làm slide',
      durationMinutes: 120,
      priority: 'HIGH',
    })
    expect(parse('dọn nhà !thap').priority).toBe('LOW')
  })

  it('lists what it understood, for the chips', () => {
    expect(parse('họp nhóm 9h30 thứ sáu 1 tiếng !cao').parts).toEqual([
      'T6',
      '09:30',
      '1 giờ',
      'Ưu tiên cao',
    ])
  })

  it('keeps words that only look like day or time words without accents', () => {
    expect(parse('gọi cho tôi lúc 9h')).toMatchObject({
      title: 'gọi cho tôi',
      startMinute: 540,
    })
    expect(parse('sửa mái nhà')).toMatchObject({
      title: 'sửa mái nhà',
      date: null,
    })
    expect(parse('nhìn kìa').date).toBeNull()
    expect(parse('nop bao cao hom nay mai').date).toBe('2026-11-24')
  })

  it('reads a part of the day typed without accents right after the time', () => {
    expect(parse('họp 8h toi')).toMatchObject({
      title: 'họp',
      startMinute: 20 * 60,
    })
    expect(parse('chạy 6h sang').title).toBe('chạy')
    expect(parse('gặp 9h tôi qua').startMinute).toBe(9 * 60)
  })

  it('leaves a meal in the title', () => {
    expect(parse('ăn tối với bạn 7h')).toMatchObject({
      title: 'ăn tối với bạn',
      startMinute: 7 * 60,
    })
    expect(parse('ăn tối 7h tối')).toMatchObject({
      title: 'ăn tối',
      startMinute: 19 * 60,
    })
    expect(parse('họp tối mai 7h')).toMatchObject({
      title: 'họp',
      startMinute: 19 * 60,
    })
  })

  it('reads "trưa" as noon', () => {
    expect(parse('ăn trưa 1h trưa').startMinute).toBe(13 * 60)
    expect(parse('họp 11h30 trưa').startMinute).toBe(11 * 60 + 30)
  })

  it('cuts the right letters after an emoji', () => {
    expect(parse('🎉 tiệc mai')).toMatchObject({
      title: '🎉 tiệc',
      date: '2026-11-25',
    })
    expect(parse('\u0301 9h').title).toBe('\u0301')
  })

  it('keeps the text when everything in it was understood', () => {
    expect(parse('mai').title).toBe('mai')
  })
})
