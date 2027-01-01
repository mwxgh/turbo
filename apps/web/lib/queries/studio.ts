import { queryOptions } from '@tanstack/react-query'

import type { StudioCategory, StudioLevel } from '@repo/types'
import type { DailyCount } from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** Shapes of the Studio API (apps/api/src/studio). */
/** A track named by another one (a framework's language). */
export interface TrackLink {
  slug: string
  title: string
}

export interface TrackSummary {
  id: string
  slug: string
  category: StudioCategory
  title: string
  summary: string
  /** FRAMEWORK: the languages it is written in, main one first; empty otherwise */
  languages: TrackLink[]
  lessons: number
  done: number
  /** Counts per level present in the track, easiest first */
  levels: { level: StudioLevel; lessons: number; done: number }[]
}

export interface TrackLesson {
  id: string
  slug: string
  title: string
  summary: string
  minutes: number
  level: StudioLevel
  done: boolean
  quizScore: number | null
  quizTotal: number | null
}

export interface TrackDetail extends Omit<
  TrackSummary,
  'lessons' | 'done' | 'levels' | 'languages'
> {
  lessons: TrackLesson[]
  /** FRAMEWORK: its languages to know first, main one first */
  languages: TrackSummary[]
  /** LANGUAGE: the frameworks written in it */
  frameworks: TrackSummary[]
}

export interface LessonLink {
  slug: string
  title: string
}

export interface LessonDetail {
  id: string
  slug: string
  title: string
  summary: string
  /** Markdown (GFM) */
  content: string
  minutes: number
  level: StudioLevel
  updatedAt: string
  /** Without answers: they come back with the quiz result */
  questions: { id: string; prompt: string; choices: string[] }[]
  track: { id: string; slug: string; title: string; category: StudioCategory }
  done: boolean
  quizScore: number | null
  quizTotal: number | null
  previous: LessonLink | null
  next: LessonLink | null
  /** 1-based place in the track, and the track's lesson count */
  position: number
  count: number
  /** Minutes of the track's lessons not finished yet, this one included */
  minutesLeft: number
}

export interface QuizResult {
  score: number
  total: number
  passed: boolean
  done: boolean
  results: {
    id: string
    chosen: number
    answer: number
    correct: boolean
    explanation: string
  }[]
}

export interface RoadmapSummary {
  slug: string
  title: string
  summary: string
  steps: number
  lessons: number
  done: number
}

/** A learner's state on one lesson: finished, opened or quizzed, not touched. */
export type LessonState = 'done' | 'started' | 'todo'

export interface RoadmapStep {
  id: string
  title: string
  description: string
  track: {
    slug: string
    title: string
    category: StudioCategory
    lessons: number
    done: number
    /** Published lessons in order, with the learner's state */
    items: {
      slug: string
      title: string
      minutes: number
      state: LessonState
    }[]
  } | null
}

export interface RoadmapDetail {
  slug: string
  title: string
  summary: string
  steps: RoadmapStep[]
}

/** GET /api/studio/dashboard */
export interface StudioDashboard {
  /** The lesson to study next; null before the first lesson or once its roadmap is finished */
  next: {
    roadmap: { slug: string; title: string } | null
    step: string | null
    track: { slug: string; title: string }
    lesson: { slug: string; title: string; minutes: number }
  } | null
  review: { due: number }
  streak: {
    current: number
    best: number
    studiedToday: boolean
    /** Days since the last study day; null: never studied */
    idleDays: number | null
    /** The last 7 days, today last; `date` is yyyy-MM-dd */
    week: { date: string; studied: boolean }[]
  }
  lessons: { done: number; total: number }
  /** Lessons finished per day */
  activity: DailyCount[]
  /** Started ones first */
  roadmaps: RoadmapSummary[]
}

/** GET /api/studio/review: today's review round. */
export interface StudioReview {
  /** Lessons due in all; `lessons` holds the first few */
  due: number
  lessons: {
    id: string
    slug: string
    title: string
    /** Reviews passed in a row */
    stage: number
    track: { slug: string; title: string }
    questions: { id: string; prompt: string; choices: string[] }[]
  }[]
  /** When the next review is due when none is today */
  upcoming: string | null
}

export interface ReviewResult extends Omit<QuizResult, 'done'> {
  nextReviewAt: string
}

export const studioKeys = {
  all: ['studio'] as const,
  /** Everything that shows the learner's progress */
  learn: ['studio', 'learn'] as const,
  dashboard: () => [...studioKeys.learn, 'dashboard'] as const,
  review: () => [...studioKeys.learn, 'review'] as const,
  tracks: () => [...studioKeys.learn, 'tracks'] as const,
  track: (slug: string) => [...studioKeys.learn, 'tracks', slug] as const,
  lesson: (track: string, lesson: string) =>
    [...studioKeys.learn, 'tracks', track, 'lessons', lesson] as const,
  roadmaps: () => [...studioKeys.learn, 'roadmaps'] as const,
  roadmap: (slug: string) => [...studioKeys.learn, 'roadmaps', slug] as const,
}

const get = <T>(path: string) => apiFetch<T>(path, { cache: 'no-store' })
const enc = encodeURIComponent

export const dashboardQueryOptions = () =>
  queryOptions({
    queryKey: studioKeys.dashboard(),
    queryFn: () => get<StudioDashboard>('/studio/dashboard'),
  })

export const reviewQueryOptions = () =>
  queryOptions({
    queryKey: studioKeys.review(),
    queryFn: () => get<StudioReview>('/studio/review'),
    // The round is walked by index: a refetch mid-round would skip or swap lessons
    staleTime: Infinity,
  })

export const tracksQueryOptions = () =>
  queryOptions({
    queryKey: studioKeys.tracks(),
    queryFn: () => get<TrackSummary[]>('/studio/tracks'),
  })

export const trackQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: studioKeys.track(slug),
    queryFn: () => get<TrackDetail>(`/studio/tracks/${enc(slug)}`),
  })

export const lessonQueryOptions = (track: string, lesson: string) =>
  queryOptions({
    queryKey: studioKeys.lesson(track, lesson),
    queryFn: () =>
      get<LessonDetail>(`/studio/tracks/${enc(track)}/lessons/${enc(lesson)}`),
  })

export const roadmapsQueryOptions = () =>
  queryOptions({
    queryKey: studioKeys.roadmaps(),
    queryFn: () => get<RoadmapSummary[]>('/studio/roadmaps'),
  })

export const roadmapQueryOptions = (slug: string) =>
  queryOptions({
    queryKey: studioKeys.roadmap(slug),
    queryFn: () => get<RoadmapDetail>(`/studio/roadmaps/${enc(slug)}`),
  })
