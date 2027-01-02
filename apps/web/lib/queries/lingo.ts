import { queryOptions } from '@tanstack/react-query'

import type {
  LingoAttempt,
  LingoBatch,
  LingoCard,
  LingoChat,
  LingoChatMessage,
  LingoContentStatus,
  LingoDeck,
  LingoItem,
  LingoLesson,
  LingoLessonModule,
  LingoPodcast,
  LingoQuestion,
  LingoTest,
} from '@repo/types'
import {
  type DailyCount,
  type ListQuery,
  type Paginated,
  listQueryToSearchParams,
} from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** Shapes of the Lingo API (apps/api/src/lingo); models come from @repo/types. */
export interface ExamSummary {
  code: string
  name: string
  /** `COURSE`: lessons, practice and words; no tests, score or roadmap */
  kind: 'EXAM' | 'COURSE'
  language: string
  available: boolean
}

export interface PartInfo {
  code: string
  name: string
  nameVi: string
  count: number
  options: number
  media: ('text' | 'audio' | 'image')[]
  /** Question and options are heard, not printed (TOEIC Part 1, 2) */
  spokenOptions: boolean
  questionsPerItem: [number, number]
  available: boolean
  published: number
}

export interface ExamDetail extends ExamSummary {
  skillTags: Record<string, string>
  difficulties: Record<'EASY' | 'MEDIUM' | 'HARD', string>
  sections: {
    code: string
    name: string
    minutes: number
    scoreMin: number
    scoreMax: number
    parts: PartInfo[]
  }[]
}

export interface Accuracy {
  correct: number
  total: number
  accuracy: number
}

export interface Dashboard {
  goal: {
    targetScore: number | null
    examDate: string | null
    newCardsPerDay: number
  }
  review: { due: number; new: number }
  totals: { attempts: number; answered: number; accuracy: number }
  parts: (Accuracy & { part: string })[]
  weakTags: (Accuracy & { tag: string; label: string })[]
  streak: number
  /** Questions answered per day */
  activity: DailyCount[]
  /** Exams only */
  roadmap: {
    target: number
    estimate: number | null
    stage: { title: string; goal: string; progress: number } | null
    week: { week: number; title: string } | null
  } | null
  /** Lessons with a practice skill (the ones with progress) */
  lessons: {
    done: number
    total: number
    next: { id: string; title: string } | null
  }
  /** Today's 15-minute session (courses only) */
  daily: { done: number; total: number } | null
  recentAttempts: {
    id: string
    mode: string
    parts: string[]
    total: number
    correct: number | null
    submittedAt: string
  }[]
}

/** One line of a listening script. */
export interface ScriptLine {
  speaker: 'M' | 'W' | 'M2' | 'W2' | 'N'
  accent?: 'US' | 'GB' | 'AU' | 'CA'
  text: string
}

export interface AttemptQuestion {
  id: string
  order: number
  type: string
  itemId: string
  section: string
  part: string
  passage: string | null
  /** Read aloud by the browser when there is no `audioUrl`; shown only on the result page */
  transcript: ScriptLine[] | null
  accent: ScriptLine['accent'] | null
  imageUrl: string | null
  /** Recorded audio of the item (temporary URL) */
  audioUrl: string | null
  text: string | null
  options: string[]
  response: { choice: number } | null
  flagged: boolean
  // Once submitted
  correct?: boolean | null
  answer?: number
  explanationVi?: string
  translationVi?: string | null
  skillTags?: string[]
  difficulty?: string
  topic?: string | null
  scene?: string | null
}

export interface Attempt {
  id: string
  exam: string
  mode: 'QUICK' | 'PRACTICE' | 'FULL_TEST' | 'PLACEMENT'
  test: { id: string; title: string; kind: 'FULL' | 'MINI' } | null
  timeLimitSec: number | null
  /** startedAt + timeLimitSec; answers after it are refused */
  deadline: string | null
  parts: string[]
  total: number
  correct: number | null
  scores: Record<
    string,
    { correct: number; total: number; scaled?: number }
  > | null
  startedAt: string
  submittedAt: string | null
  questions: AttemptQuestion[]
}

export interface TestPart {
  code: string
  name: string
  nameVi: string
  section: string
  questions: number
  target: number
}

export type TestSummary = Omit<LingoTest, 'items' | 'attempts'> & {
  parts: TestPart[]
  questions: number
  timeLimitSec: number
  /** The learner's submitted attempts */
  attempts: number
  /** Everyone's submitted attempts */
  takers: number
}

export type TestDetail = Omit<TestSummary, 'attempts' | 'takers'> & {
  attempts: Pick<
    Attempt,
    'id' | 'mode' | 'parts' | 'correct' | 'total' | 'scores' | 'submittedAt'
  >[]
}

/** GET /lingo/roadmap/:exam (apps/api/src/lingo/roadmap.ts). */
export interface RoadmapTask {
  id: string
  kind: 'placement' | 'words' | 'part' | 'tests' | 'score'
  label: string
  detail: string
  progress: number
  done: boolean
  part?: string
  testKind?: 'MINI' | 'FULL'
}

export interface RoadmapStage {
  id: string
  title: string
  goal: string
  tips: string[]
  status: 'done' | 'passed' | 'current' | 'upcoming'
  passScore: number | null
  tasks: RoadmapTask[]
}

/** One week of the 12-week plan (apps/api/src/lingo/study-plan.ts). */
export interface PlanWeek {
  week: number
  phase: string
  title: string
  focus: string
  tips: string[]
  start: string | null
  end: string | null
  status: 'done' | 'missed' | 'current' | 'upcoming'
  tasks: RoadmapTask[]
  lessons: { id: string; title: string }[]
}

export interface StudyPlan {
  /** Day of the first placement test, null before it */
  start: string | null
  currentWeek: number | null
  weeks: PlanWeek[]
}

export interface Roadmap {
  target: number
  estimate: number | null
  accuracy: number
  stages: RoadmapStage[]
  plan: StudyPlan
}

/** Progress of a lesson's skill from the learner's latest answers (apps/api/src/lingo/lessons.service.ts). */
export interface LessonProgress {
  answered: number
  correct: number
  accuracy: number
  done: boolean
}

export interface LessonPractice {
  part: string
  skillTag?: string
}

export interface LessonSummary {
  id: string
  title: string
  summary: string
  minutes: number
  parts: string[]
  practice: LessonPractice | null
  progress: LessonProgress | null
}

/** GET /lingo/lessons/:exam */
export interface Course {
  modules: {
    id: string
    title: string
    description: string
    lessons: LessonSummary[]
  }[]
}

/** GET /lingo/lessons/:exam/:id */
export interface Lesson extends LessonSummary {
  /** Markdown (GFM) */
  content: string
  keyPoints: string[]
  previous: { id: string; title: string } | null
  next: { id: string; title: string } | null
}

/** GET /lingo/podcasts/:exam: one episode of the list; the slug is the id. */
export type PodcastSummary = Pick<
  LingoPodcast,
  'title' | 'series' | 'summary' | 'difficulty'
> & { id: string }

/** GET /lingo/podcasts/:exam/series: a show with its episode count and levels. */
/** Episodes in which the searched words are said, with the matching lines. */
export interface PodcastSearchHit {
  id: string
  title: string
  series: string
  matches: { line: number; start: number; text: string }[]
}

export interface PodcastSeries {
  name: string
  count: number
  difficulties: LingoPodcast['difficulty'][]
}

/** One transcript line, in seconds from the start of the audio; `words` = start of each word of `text`. */
export interface PodcastLine {
  start: number
  end: number
  text: string
  words?: number[]
}

/** GET /lingo/podcasts/:exam/:id; `prev` / `next` are the neighbouring episodes. */
export type Podcast = PodcastSummary &
  Pick<LingoPodcast, 'sourceUrl'> & {
    lines: PodcastLine[]
    audioUrl: string
    prev: Pick<PodcastSummary, 'id' | 'title'> | null
    next: Pick<PodcastSummary, 'id' | 'title'> | null
  }

/** GET /lingo/attempts: one row of the learner's history. */
export type AttemptListItem = Omit<LingoAttempt, 'scores' | 'test'> & {
  scores: Attempt['scores']
  test: Attempt['test']
}

export type AdminTest = Omit<LingoTest, 'items' | 'batch'> & {
  items: AdminItem[]
  batch: Pick<LingoBatch, 'id' | 'status' | 'message'> | null
}

export type DeckWithStats = LingoDeck & {
  cards: number
  started: number
  due: number
  learned: number
}

export type ReviewCard = LingoCard & { isNew: boolean; state: number }

/** A hit of GET /lingo/cards/search. */
export type CardHit = Pick<
  LingoCard,
  | 'id'
  | 'term'
  | 'pos'
  | 'reading'
  | 'meaningVi'
  | 'example'
  | 'exampleVi'
  | 'deckId'
> & { deckTitle: string }

export type AdminItem = LingoItem & { questions: LingoQuestion[] }

export interface ImportResult {
  batchId?: string
  succeeded: number
  duplicates: number
  failed: number
  errors: { line: number; issues: string[] }[]
}

export type DailyStepId = 'WORDS' | 'INPUT' | 'WRITE' | 'FIX'

export interface WritingFeedback {
  corrected: string
  notes: string[]
}

/** GET /lingo/daily/:exam (apps/api/src/lingo/daily.service.ts) */
export interface DailyPlan {
  steps: { id: DailyStepId; done: boolean }[]
  /** Due cards, then new ones; empty once the step is done */
  cards: ReviewCard[]
  input: string | null
  fix: { mistakes: number; lesson: { id: string; title: string } | null } | null
  writing: {
    words: Pick<LingoCard, 'id' | 'term' | 'meaningVi' | 'example'>[]
    text: string | null
    feedback: WritingFeedback | null
  }
}

export const lingoKeys = {
  all: ['lingo'] as const,
  daily: (code: string) => [...lingoKeys.all, 'daily', code] as const,
  exam: (code: string) => [...lingoKeys.all, 'exam', code] as const,
  dashboard: (code: string) => [...lingoKeys.all, 'dashboard', code] as const,
  review: (exam?: string) =>
    [...lingoKeys.all, 'review', exam ?? 'all'] as const,
  decks: (exam?: string) => [...lingoKeys.all, 'decks', exam ?? 'all'] as const,
  podcastSearch: (code: string, q: string) =>
    [...lingoKeys.all, 'podcasts', code, 'search', q] as const,
  cardSearch: (q: string, exam?: string) =>
    [...lingoKeys.all, 'cards', 'search', exam ?? 'all', q] as const,
  mistakes: (code: string) => [...lingoKeys.all, 'mistakes', code] as const,
  roadmap: (code: string) => [...lingoKeys.all, 'roadmap', code] as const,
  lessons: (code: string) => [...lingoKeys.all, 'lessons', code] as const,
  lesson: (code: string, id: string) =>
    [...lingoKeys.all, 'lessons', code, id] as const,
  podcasts: (code: string, series?: string) =>
    [...lingoKeys.all, 'podcasts', code, { series }] as const,
  podcastSeries: (code: string) =>
    [...lingoKeys.all, 'podcast-series', code] as const,
  podcast: (code: string, id: string) =>
    [...lingoKeys.all, 'podcasts', code, id] as const,
  attempts: (query: ListQuery) =>
    [...lingoKeys.all, 'attempts', query] as const,
  adminItems: (query: ListQuery) =>
    [...lingoKeys.all, 'admin', 'items', query] as const,
  batches: () => [...lingoKeys.all, 'admin', 'batches'] as const,
  adminDashboard: (code: string) =>
    [...lingoKeys.all, 'admin', 'dashboard', code] as const,
  tests: (exam: string, query: ListQuery) =>
    [...lingoKeys.all, 'tests', exam, query] as const,
  test: (id: string) => [...lingoKeys.all, 'test', id] as const,
  adminTests: (query: ListQuery) =>
    [...lingoKeys.all, 'admin', 'tests', query] as const,
  adminTest: (id: string) => [...lingoKeys.all, 'admin', 'test', id] as const,
  adminCourse: (exam: string) =>
    [...lingoKeys.all, 'admin', 'course', exam] as const,
  adminLesson: (id: string) =>
    [...lingoKeys.all, 'admin', 'lesson', id] as const,
  chats: () => [...lingoKeys.all, 'chats'] as const,
  chat: (id: string) => [...lingoKeys.all, 'chats', id] as const,
}

const get = <T>(path: string) => apiFetch<T>(path, { cache: 'no-store' })

export const examsQueryOptions = () =>
  queryOptions({
    queryKey: [...lingoKeys.all, 'exams'],
    queryFn: () => get<ExamSummary[]>('/lingo/exams'),
  })

export const examQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.exam(code),
    queryFn: () => get<ExamDetail>(`/lingo/exams/${encodeURIComponent(code)}`),
  })

export const dashboardQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.dashboard(code),
    queryFn: () =>
      get<Dashboard>(`/lingo/dashboard/${encodeURIComponent(code)}`),
  })

export const dailyQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.daily(code),
    queryFn: () => get<DailyPlan>(`/lingo/daily/${encodeURIComponent(code)}`),
    // Refetched after each step; in between it would reshuffle the cards
    staleTime: Infinity,
  })

/** GET /lingo/admin/dashboard/:exam (apps/api/src/lingo/admin.service.ts) */
export interface TeachDashboard {
  items: Record<LingoContentStatus, number>
  tests: Record<LingoContentStatus, number>
  lessons: Record<LingoContentStatus, number>
  /** Learners with a submitted attempt in the chart's days */
  activeLearners: number
  /** Attempts submitted per day */
  activity: DailyCount[]
}

export const teachDashboardQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.adminDashboard(code),
    queryFn: () =>
      get<TeachDashboard>(`/lingo/admin/dashboard/${encodeURIComponent(code)}`),
  })

export const reviewQueryOptions = (exam?: string) =>
  queryOptions({
    queryKey: lingoKeys.review(exam),
    queryFn: () =>
      get<{ newPerDay: number; cards: ReviewCard[] }>(
        `/lingo/review${exam ? `?exam=${encodeURIComponent(exam)}` : ''}`,
      ),
    // A session works on a snapshot: refetching mid-session would reshuffle it
    staleTime: Infinity,
  })

export const decksQueryOptions = (exam?: string) =>
  queryOptions({
    queryKey: lingoKeys.decks(exam),
    queryFn: () =>
      get<DeckWithStats[]>(
        `/lingo/decks${exam ? `?exam=${encodeURIComponent(exam)}` : ''}`,
      ),
  })

export const cardSearchQueryOptions = (q: string, exam?: string) =>
  queryOptions({
    queryKey: lingoKeys.cardSearch(q, exam),
    queryFn: () =>
      get<{ items: CardHit[] }>(
        `/lingo/cards/search?${new URLSearchParams({ q, ...(exam && { exam }) })}`,
      ),
    enabled: q.length >= 2,
    staleTime: 60_000,
  })

export const mistakesQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.mistakes(code),
    queryFn: () =>
      get<(AttemptQuestion & { answeredAt: string })[]>(
        `/lingo/mistakes/${encodeURIComponent(code)}`,
      ),
  })

export const roadmapQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.roadmap(code),
    queryFn: () => get<Roadmap>(`/lingo/roadmap/${encodeURIComponent(code)}`),
  })

export const lessonsQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.lessons(code),
    queryFn: () => get<Course>(`/lingo/lessons/${encodeURIComponent(code)}`),
  })

export const lessonQueryOptions = (code: string, id: string) =>
  queryOptions({
    queryKey: lingoKeys.lesson(code, id),
    queryFn: () =>
      get<Lesson>(
        `/lingo/lessons/${encodeURIComponent(code)}/${encodeURIComponent(id)}`,
      ),
  })

export const podcastsQueryOptions = (code: string, series?: string) =>
  queryOptions({
    queryKey: lingoKeys.podcasts(code, series),
    queryFn: () =>
      get<PodcastSummary[]>(
        `/lingo/podcasts/${encodeURIComponent(code)}${series === undefined ? '' : `?series=${encodeURIComponent(series)}`}`,
      ),
  })

export const podcastSeriesQueryOptions = (code: string) =>
  queryOptions({
    queryKey: lingoKeys.podcastSeries(code),
    queryFn: () =>
      get<PodcastSeries[]>(
        `/lingo/podcasts/${encodeURIComponent(code)}/series`,
      ),
  })

export const podcastSearchQueryOptions = (code: string, q: string) =>
  queryOptions({
    queryKey: lingoKeys.podcastSearch(code, q),
    queryFn: () =>
      get<PodcastSearchHit[]>(
        `/lingo/podcasts/${code}/search?${new URLSearchParams({ q })}`,
      ),
    enabled: q.length >= 2,
  })

export const podcastQueryOptions = (code: string, id: string) =>
  queryOptions({
    queryKey: lingoKeys.podcast(code, id),
    queryFn: () =>
      get<Podcast>(
        `/lingo/podcasts/${encodeURIComponent(code)}/${encodeURIComponent(id)}`,
      ),
  })

/** GET /lingo/admin/courses/:exam: every module with all its lessons (drafts too) */
export type AdminCourse = (LingoLessonModule & {
  lessons: Pick<
    LingoLesson,
    | 'id'
    | 'slug'
    | 'title'
    | 'status'
    | 'order'
    | 'minutes'
    | 'parts'
    | 'practicePart'
    | 'practiceSkillTag'
    | 'updatedAt'
  >[]
})[]

/** GET /lingo/admin/lessons/:id */
export type AdminLesson = LingoLesson & {
  module: Pick<LingoLessonModule, 'id' | 'exam' | 'slug' | 'title'>
}

export const adminCourseQueryOptions = (exam: string) =>
  queryOptions({
    queryKey: lingoKeys.adminCourse(exam),
    queryFn: () =>
      get<AdminCourse>(`/lingo/admin/courses/${encodeURIComponent(exam)}`),
  })

export const adminLessonQueryOptions = (id: string) =>
  queryOptions({
    queryKey: lingoKeys.adminLesson(id),
    queryFn: () =>
      get<AdminLesson>(`/lingo/admin/lessons/${encodeURIComponent(id)}`),
  })

/** The learner's attempts, newest first. */
export const attemptsQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: lingoKeys.attempts(query),
    queryFn: () =>
      get<Paginated<AttemptListItem>>(
        `/lingo/attempts?${listQueryToSearchParams(query).toString()}`,
      ),
  })

export const adminItemsQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: lingoKeys.adminItems(query),
    queryFn: () =>
      get<Paginated<AdminItem>>(
        `/lingo/admin/items?${listQueryToSearchParams(query)}`,
      ),
  })

export const batchesQueryOptions = () =>
  queryOptions({
    queryKey: lingoKeys.batches(),
    queryFn: () =>
      get<
        (LingoBatch & {
          createdBy: { name: string | null; email: string | null }
        })[]
      >('/lingo/admin/batches'),
  })

// ─── Tests ──────────────────────────────────────────────────────────────────

export const testsQueryOptions = (exam: string, query: ListQuery) =>
  queryOptions({
    queryKey: lingoKeys.tests(exam, query),
    queryFn: () =>
      get<Paginated<TestSummary>>(
        `/lingo/exams/${encodeURIComponent(exam)}/tests?${listQueryToSearchParams(query).toString()}`,
      ),
  })

export const testQueryOptions = (id: string) =>
  queryOptions({
    queryKey: lingoKeys.test(id),
    queryFn: () => get<TestDetail>(`/lingo/tests/${encodeURIComponent(id)}`),
  })

export const adminTestsQueryOptions = (query: ListQuery) =>
  queryOptions({
    queryKey: lingoKeys.adminTests(query),
    queryFn: () =>
      get<Paginated<Omit<TestSummary, 'attempts'> & { attempts: number }>>(
        `/lingo/admin/tests?${listQueryToSearchParams(query).toString()}`,
      ),
  })

export const adminTestQueryOptions = (id: string) =>
  queryOptions({
    queryKey: lingoKeys.adminTest(id),
    queryFn: () =>
      get<AdminTest>(`/lingo/admin/tests/${encodeURIComponent(id)}`),
  })

// ─── AI tutor chat ──────────────────────────────────────────────────────────

export type ChatDetail = LingoChat & { messages: LingoChatMessage[] }

/** Newest conversations first (the API default sort). */
export const chatsQueryOptions = () =>
  queryOptions({
    queryKey: lingoKeys.chats(),
    queryFn: () =>
      get<Paginated<LingoChat>>(
        `/lingo/chats?${listQueryToSearchParams({ pageSize: 50 }).toString()}`,
      ),
  })

export const chatQueryOptions = (id: string) =>
  queryOptions({
    queryKey: lingoKeys.chat(id),
    queryFn: () => get<ChatDetail>(`/lingo/chats/${encodeURIComponent(id)}`),
  })
