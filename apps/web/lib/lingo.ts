/** The exam a page shows when none is chosen (also the only one with a roadmap). */
export const DEFAULT_EXAM = 'TOEIC_LR'

/** Languages of the first step of `/lingo`; their courses are the api's exams with that `language`. */
export const LANGUAGES = [
  { code: 'en', name: 'Tiếng Anh', glyph: 'En' },
  { code: 'zh', name: 'Tiếng Trung', glyph: '中' },
  { code: 'ja', name: 'Tiếng Nhật', glyph: '日' },
] as const
export type Language = (typeof LANGUAGES)[number]

export const findLanguage = (code: unknown): Language | undefined =>
  LANGUAGES.find((language) => language.code === code)

/** The course opened last in this browser, for "Học tiếp". */
export const LAST_COURSE_COOKIE = 'lingo_course'

/** The exam room (open attempt) and the result page (submitted). */
export const takeHref = (attemptId: string) =>
  `/lingo/attempts/${encodeURIComponent(attemptId)}/take` as const
export const resultHref = (attemptId: string) =>
  `/lingo/attempts/${encodeURIComponent(attemptId)}` as const

/** Time spent: "42 phút", "1 giờ 5 phút", "35 giây". */
export function duration(ms: number) {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return `${Math.max(0, Math.round(ms / 1000))} giây`
  const h = Math.floor(minutes / 60)
  return h ? `${h} giờ ${minutes % 60} phút` : `${minutes} phút`
}

/** Parts of a course that is not an exam have a name, not a number. */
const NAMED_PARTS: Record<string, string> = {
  GRAMMAR: 'Ngữ pháp',
  LISTENING: 'Nghe',
  PRONUNCIATION: 'Phát âm',
  READING: 'Đọc',
}
export const partLabel = (code: string) =>
  NAMED_PARTS[code] ?? code.replace('P', 'Part ')

/** The course (or one lesson) of an exam. */
export const lessonsHref = (exam: string, lesson?: string) =>
  `/lingo/lessons${lesson ? `/${lesson}` : ''}?exam=${exam}` as const

/** The podcasts of a course, or one episode (`at`: start at that second). */
export const podcastsHref = (exam: string, podcast?: string, at?: number) =>
  `/lingo/podcasts${podcast ? `/${podcast}` : ''}?exam=${exam}${at === undefined ? '' : `&t=${Math.floor(at)}`}` as const

/** The episodes of one podcast series. */
export const podcastSeriesHref = (exam: string, series: string) =>
  `/lingo/podcasts?exam=${exam}&series=${encodeURIComponent(series)}` as const

/** The teacher pages of a course (admins): `/lingo/<exam>/teach<path>`. */
export const teachHref = (exam: string, path = '') =>
  `/lingo/${exam}/teach${path}` as const

/** The 15-minute session of a course. */
export const dailyHref = (exam: string) => `/lingo/today?exam=${exam}` as const

/** `?exam=` of a page, else the default exam (old links have none). */
export const examParam = (raw: string | string[] | undefined) =>
  typeof raw === 'string' && raw ? raw : DEFAULT_EXAM

/** Sum of the scaled section scores (TOEIC 10–990), null outside a full test. */
export function scaledTotal(
  scores: Record<string, { scaled?: number }> | null,
): number | null {
  const scaled = Object.values(scores ?? {}).map((s) => s.scaled)
  if (!scaled.length) return null
  let total = 0
  for (const s of scaled) {
    if (s === undefined) return null
    total += s
  }
  return total
}

/** Test recipes by level for the AI generator (the teacher site). */
export const LEVEL_PRESETS = [
  {
    id: 'foundation',
    label: 'Mất gốc (dưới 350)',
    kind: 'MINI',
    difficulty: 'EASY',
  },
  {
    id: 'basic',
    label: 'Trung bình (450–600)',
    kind: 'MINI',
    difficulty: 'MEDIUM',
  },
  { id: 'good', label: 'Khá (650–800)', kind: 'FULL', difficulty: 'MEDIUM' },
  { id: 'advanced', label: 'Giỏi (800+)', kind: 'FULL', difficulty: 'HARD' },
] as const

export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`

export const LETTERS = ['A', 'B', 'C', 'D', 'E']

/**
 * How the learner rates a card (FSRS grade underneath; Hard = 2 has no button): "Khó" brings it
 * back later in the session, the others space it out. "Đã biết" (key 4) is separate: markCardKnown.
 */
export const RATINGS = [
  { value: 4, label: 'Dễ', key: '1', tone: 'easy' },
  { value: 3, label: 'Trung bình', key: '2', tone: 'medium' },
  { value: 1, label: 'Khó', key: '3', tone: 'hard' },
] as const
