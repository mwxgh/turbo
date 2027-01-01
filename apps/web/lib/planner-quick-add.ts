import { addDays, getDay } from 'date-fns'

import type { PlannerPriority, PlannerRepeat } from '@repo/types'

import { dayKey, formatMinute, parseDay } from './planner'

export interface QuickAdd {
  title: string
  /** `yyyy-MM-dd`, or null: no day said (the backlog) */
  date: string | null
  /** Minutes after midnight; null: all day */
  startMinute: number | null
  durationMinutes?: number
  priority?: PlannerPriority
  repeat?: PlannerRepeat
  /** What was understood, in words, for the chips under the box ("Ngày mai", "09:00" …) */
  parts: string[]
}

/**
 * One character to one of the same UTF-16 length, so indexes into the result line up with
 * `text`: an emoji (two units) or a letter whose case changes length stays as it is.
 */
const sameLength =
  (map: (char: string) => string) =>
  (char: string): string => {
    const out = map(char)
    return out.length === char.length ? out : char
  }

const lowerChar = sameLength((char) => char.toLowerCase())
const foldChar = sameLength((char) =>
  char === 'đ' || char === 'Đ'
    ? 'd'
    : (
        char.normalize('NFD').replace(/\p{Diacritic}/gu, '')[0] ?? char
      ).toLowerCase(),
)

/** Lower case, accents kept, same length as `text`. */
const lower = (text: string) => Array.from(text, lowerChar).join('')
/** Lower case, no accents, same length as `text` (which must be NFC). */
const fold = (text: string) => Array.from(text, foldChar).join('')

const WEEKDAYS: Record<string, number> = {
  '2': 1,
  hai: 1,
  '3': 2,
  ba: 2,
  '4': 3,
  tu: 3,
  '5': 4,
  nam: 4,
  '6': 5,
  sau: 5,
  '7': 6,
  bay: 6,
}
const WEEKDAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

const B = String.raw`(?<![\p{L}\p{N}])`
const E = String.raw`(?![\p{L}\p{N}])`

/**
 * Reads "họp nhóm 9h sáng mai !cao" the way a person writes it: the day (hôm nay, mai, ngày
 * kia, thứ hai … chủ nhật, 24/11), the time (9h, 9h30, 14:30, 3 giờ chiều), a length (45 phút,
 * 2 tiếng), a repeat (mỗi ngày, hằng tuần, hàng tháng, thứ 2-6; starts today when no day is
 * said) and `!cao` / `!thap`. What is left is the title. No AI: plain rules, so it works
 * offline and gives the same answer every time.
 */
export function parseQuickAdd(input: string, today: string): QuickAdd {
  const text = input.normalize('NFC')
  const folded = fold(text)
  // Words that lose their meaning without accents ("tôi" is not "tối", "mái" is not "mai")
  // are matched on this one: as typed, or typed with no accents at all
  const lowered = lower(text)
  const cut: [number, number][] = []
  const parts: string[] = []
  const result: QuickAdd = { title: '', date: null, startMinute: null, parts }

  /** First match of `pattern` not overlapping what was already taken. */
  const take = (pattern: string, source = folded) => {
    for (const match of source.matchAll(new RegExp(pattern, 'gu'))) {
      const start = match.index
      const end = start + match[0].length
      if (cut.some(([a, b]) => start < b && end > a)) continue
      cut.push([start, end])
      return match
    }
    return null
  }

  /** `pattern` starting exactly at `index`, if that part is not taken yet. */
  const takeAt = (pattern: string, index: number, source = folded) => {
    const re = new RegExp(pattern, 'uy')
    re.lastIndex = index
    const match = re.exec(source)
    if (!match) return null
    const end = index + match[0].length
    if (cut.some(([a, b]) => index < b && end > a)) return null
    cut.push([index, end])
    return match
  }

  // Repeat, before the day: "mỗi ngày" is not a date
  const REPEAT_WORDS = {
    ngay: 'DAILY',
    tuan: 'WEEKLY',
    thang: 'MONTHLY',
  } as const
  const REPEAT_LABELS = {
    DAILY: 'Hằng ngày',
    WEEKDAYS: 'Thứ 2 – 6',
    WEEKLY: 'Hằng tuần',
    MONTHLY: 'Hằng tháng',
  } as const
  const every = take(`${B}(?:moi|hang) (ngay|tuan|thang)${E}`)
  if (every) result.repeat = REPEAT_WORDS[every[1] as keyof typeof REPEAT_WORDS]
  else if (take(`${B}(?:thu 2 ?- ?6|t2 ?- ?6|ngay thuong)${E}`))
    result.repeat = 'WEEKDAYS'
  if (result.repeat) parts.push(REPEAT_LABELS[result.repeat])

  // Day
  const todayDate = parseDay(today)
  const setDay = (date: Date, label: string) => {
    result.date = dayKey(date)
    parts.push(label)
  }
  if (take(`${B}h[ôo]m nay${E}`, lowered)) setDay(todayDate, 'Hôm nay')
  else if (take(`${B}(?:ng[àa]y )?kia${E}`, lowered))
    setDay(addDays(todayDate, 2), 'Ngày kia')
  else if (take(`${B}(?:ng[àa]y )?mai${E}`, lowered))
    setDay(addDays(todayDate, 1), 'Ngày mai')
  else {
    const named = take(
      `${B}(?:thu (hai|ba|tu|nam|sau|bay|[2-7])|(chu nhat|cn))${E}`,
    )
    if (named) {
      const target = named[2] ? 0 : WEEKDAYS[named[1]!]!
      const ahead = (target - getDay(todayDate) + 7) % 7
      setDay(addDays(todayDate, ahead), WEEKDAY_NAMES[target]!)
    } else {
      const dm = take(`${B}(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}))?${E}`)
      if (dm) {
        const month = Number(dm[2])
        const dayOfMonth = Number(dm[1])
        let year = dm[3] ? Number(dm[3]) : todayDate.getFullYear()
        let date = new Date(year, month - 1, dayOfMonth)
        // Right month and day, or it is not a date ("31/2")
        if (date.getMonth() === month - 1 && date.getDate() === dayOfMonth) {
          // "5/1" said in December means next January
          if (!dm[3] && dayKey(date) < today) {
            year += 1
            date = new Date(year, month - 1, dayOfMonth)
          }
          setDay(date, `${dayOfMonth}/${month}`)
        } else cut.pop()
      }
    }
  }

  // Time of day: 9h, 9h30, 9:30, 9 giờ 30. A part of the day sets AM / PM: "chiều" / "tối"
  // make 1–11 an afternoon hour, "trưa" makes 1–3 one ("1h trưa" is 13:00). Right after the
  // time it may come without accents ("8h toi"); elsewhere it needs them ("tôi" is not "tối")
  // and a meal ("ăn tối", "bữa trưa") stays in the title.
  const clock = take(`${B}(\\d{1,2})(?:(?:h|:| gio ?)(\\d{2})?|h)${E}`)
  if (clock) {
    const PERIOD = String.raw`(chi[ềe]u|t[ốo]i|tr[ưu]a|s[áa]ng)`
    const period =
      takeAt(` ${PERIOD}${E}`, clock.index + clock[0].length, lowered) ??
      take(`${B}(?<!(?:ăn|an|bữa|bua) )(chiều|tối|trưa|sáng)${E}`, lowered)
    const word = fold(period?.[1] ?? '')
    let hour = Number(clock[1])
    const minute = Number(clock[2] ?? 0)
    if ((word === 'chieu' || word === 'toi') && hour >= 1 && hour <= 11)
      hour += 12
    if (word === 'trua' && hour >= 1 && hour <= 3) hour += 12
    if (hour < 24 && minute < 60) {
      result.startMinute = hour * 60 + minute
      parts.push(formatMinute(result.startMinute))
    } else {
      // Not a time: keep it (and its part of the day) in the title
      for (const m of [clock, period])
        if (m)
          cut.splice(
            cut.findIndex(([a]) => a === m.index),
            1,
          )
    }
  }
  if (result.startMinute === null) {
    // "lúc" with no time after it stays in the title
  } else take(`${B}luc${E}`)

  // Length: 45 phút, 2 tiếng, 1.5 tiếng
  const minutes = take(`${B}(\\d{1,4}) ?(?:phut|p)${E}`)
  const hours = take(`${B}(\\d{1,2}(?:[.,]\\d)?) ?tieng${E}`)
  const length = minutes
    ? Number(minutes[1])
    : hours
      ? Math.round(Number(hours[1]!.replace(',', '.')) * 60)
      : null
  if (length !== null && length >= 5 && length <= 1440) {
    result.durationMinutes = length
    parts.push(length % 60 === 0 ? `${length / 60} giờ` : `${length} phút`)
  } else {
    for (const m of [minutes, hours])
      if (m)
        cut.splice(
          cut.findIndex(([a]) => a === m.index),
          1,
        )
  }

  // Priority
  if (take(`${B}!(?:cao|gap)${E}`)) {
    result.priority = 'HIGH'
    parts.push('Ưu tiên cao')
  } else if (take(`${B}!thap${E}`)) {
    result.priority = 'LOW'
    parts.push('Ưu tiên thấp')
  } else if (take(`${B}!vua${E}`)) {
    result.priority = 'MEDIUM'
    parts.push('Ưu tiên vừa')
  }

  // A repeat with no day said starts today
  if (result.repeat && result.date === null) {
    result.date = today
    parts.push('Hôm nay')
  }

  // Title: the text without what was understood
  let title = ''
  let at = 0
  for (const [start, end] of [...cut].sort((a, b) => a[0] - b[0])) {
    title += text.slice(at, start)
    at = end
  }
  title += text.slice(at)
  title = title.replace(/\s+/g, ' ').replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '')
  result.title = title || text.trim()
  return result
}
