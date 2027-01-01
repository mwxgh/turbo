import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import { type Prisma, StudioLevel, StudioStatus } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import {
  ACTIVITY_DAYS,
  activitySince,
  addDaysToKey,
  dailyCounts,
  dayStreak,
  daysBetween,
  longestDayStreak,
  toDateKey,
} from '@repo/utils'

import { nextReview } from './review'

/** Share of quiz answers that must be right to finish a lesson by its quiz. */
export const PASS_RATIO = 0.7

export const published = { status: StudioStatus.PUBLISHED }
/** Easiest level first (enum order), then the order inside the level. */
const lessonOrder = [
  { level: 'asc' as const },
  { order: 'asc' as const },
  { title: 'asc' as const },
]

export const quizPassed = (score: number, total: number) =>
  total > 0 && score / total >= PASS_RATIO

/** Days shown in the dashboard's week strip, ending today. */
export const STREAK_WEEK = 7

/** Lessons handed out per review round. */
export const REVIEW_BATCH = 5

/** A learner's state on one lesson, as a roadmap shows it. */
export type LessonState = 'done' | 'started' | 'todo'

/** Learner side of Studio: published tracks, lessons and roadmaps, with the learner's progress. */
@Injectable()
export class LearnService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ids of the given lessons the learner has finished. */
  private async doneIds(userId: string, lessonIds: string[]) {
    if (!lessonIds.length) return new Set<string>()
    const rows = await this.prisma.studioProgress.findMany({
      where: {
        userId,
        lessonId: { in: lessonIds },
        completedAt: { not: null },
      },
      select: { lessonId: true },
    })
    return new Set(rows.map((row) => row.lessonId))
  }

  /** Every published track with its lesson count and how many the learner finished. */
  tracks(userId: string) {
    return this.summaries(userId)
  }

  /**
   * Published tracks (of `where`) as cards: lesson and done counts, per level too, and a
   * framework's published languages, main one first.
   */
  private async summaries(
    userId: string,
    where: Prisma.StudioTrackWhereInput = {},
  ) {
    const tracks = await this.prisma.studioTrack.findMany({
      where: { ...where, ...published },
      orderBy: [{ category: 'asc' }, { order: 'asc' }, { title: 'asc' }],
      select: {
        id: true,
        slug: true,
        category: true,
        title: true,
        summary: true,
        lessons: { where: published, select: { id: true, level: true } },
        languages: {
          where: { language: published },
          orderBy: { order: 'asc' },
          select: { language: { select: { slug: true, title: true } } },
        },
      },
    })
    const done = await this.doneIds(
      userId,
      tracks.flatMap((track) => track.lessons.map((lesson) => lesson.id)),
    )
    return tracks.map(({ lessons, languages, ...track }) => ({
      ...track,
      languages: languages.map((link) => link.language),
      lessons: lessons.length,
      done: lessons.filter((lesson) => done.has(lesson.id)).length,
      /** Lesson and done counts per level present in the track, easiest first */
      levels: Object.values(StudioLevel).flatMap((level) => {
        const inLevel = lessons.filter((lesson) => lesson.level === level)
        return inLevel.length
          ? [
              {
                level,
                lessons: inLevel.length,
                done: inLevel.filter((lesson) => done.has(lesson.id)).length,
              },
            ]
          : []
      }),
    }))
  }

  /**
   * One track with its lessons and the learner's progress. `languages`: a framework's languages
   * (main one first); `frameworks`: the frameworks written in a language. Both as track cards.
   */
  async track(userId: string, slug: string) {
    const track = await this.prisma.studioTrack.findFirst({
      where: { slug, ...published },
      select: {
        id: true,
        slug: true,
        category: true,
        title: true,
        summary: true,
        lessons: {
          where: published,
          orderBy: lessonOrder,
          select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            minutes: true,
            level: true,
          },
        },
        languages: { orderBy: { order: 'asc' }, select: { languageId: true } },
      },
    })
    if (!track) throw new NotFoundException('Track not found')
    const { languages: links, ...detail } = track
    const [progress, related] = await Promise.all([
      this.prisma.studioProgress.findMany({
        where: { userId, lessonId: { in: track.lessons.map((l) => l.id) } },
      }),
      this.summaries(userId, {
        OR: [
          { frameworks: { some: { frameworkId: track.id } } },
          { languages: { some: { languageId: track.id } } },
        ],
      }),
    ])
    const languageIds = links.map((link) => link.languageId)
    const byLesson = new Map(progress.map((row) => [row.lessonId, row]))
    return {
      ...detail,
      languages: related
        .filter((t) => languageIds.includes(t.id))
        .sort((a, b) => languageIds.indexOf(a.id) - languageIds.indexOf(b.id)),
      frameworks: related.filter((t) =>
        t.languages.some((language) => language.slug === track.slug),
      ),
      lessons: track.lessons.map((lesson) => {
        const row = byLesson.get(lesson.id)
        return {
          ...lesson,
          done: Boolean(row?.completedAt),
          quizScore: row?.quizScore ?? null,
          quizTotal: row?.quizTotal ?? null,
        }
      }),
    }
  }

  /** One lesson to read: quiz questions without their answers, the previous and next lesson. */
  async lesson(userId: string, trackSlug: string, lessonSlug: string) {
    const track = await this.prisma.studioTrack.findFirst({
      where: { slug: trackSlug, ...published },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        lessons: {
          where: published,
          orderBy: lessonOrder,
          select: { id: true, slug: true, title: true, minutes: true },
        },
      },
    })
    const index = track?.lessons.findIndex((l) => l.slug === lessonSlug) ?? -1
    const current = track?.lessons[index]
    if (!track || !current) throw new NotFoundException('Lesson not found')

    const [lesson, progress, done] = await Promise.all([
      this.prisma.studioLesson.findUniqueOrThrow({
        where: { id: current.id },
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          content: true,
          minutes: true,
          level: true,
          updatedAt: true,
          questions: {
            orderBy: { order: 'asc' },
            select: { id: true, prompt: true, choices: true },
          },
        },
      }),
      this.prisma.studioProgress.findUnique({
        where: {
          userId_lessonId: { userId, lessonId: current.id },
        },
      }),
      this.doneIds(
        userId,
        track.lessons.map((l) => l.id),
      ),
    ])
    const { lessons, ...trackInfo } = track
    const link = (i: number) => {
      const other = lessons[i]
      return other ? { slug: other.slug, title: other.title } : null
    }
    return {
      ...lesson,
      track: trackInfo,
      done: Boolean(progress?.completedAt),
      quizScore: progress?.quizScore ?? null,
      quizTotal: progress?.quizTotal ?? null,
      previous: link(index - 1),
      next: link(index + 1),
      /** 1-based place of the lesson in its track, and the track's lesson count */
      position: index + 1,
      count: lessons.length,
      /** Minutes of the track's lessons not finished yet, this one included */
      minutesLeft: lessons
        .filter((l) => !done.has(l.id))
        .reduce((n, l) => n + l.minutes, 0),
    }
  }

  /** Published roadmaps with their size and the learner's share done. */
  async roadmaps(userId: string) {
    const roadmaps = await this.prisma.studioRoadmap.findMany({
      where: published,
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      select: {
        slug: true,
        title: true,
        summary: true,
        steps: {
          select: {
            track: {
              select: {
                status: true,
                lessons: { where: published, select: { id: true } },
              },
            },
          },
        },
      },
    })
    const lessonIds = (steps: (typeof roadmaps)[number]['steps']) =>
      steps.flatMap(({ track }) =>
        track?.status === StudioStatus.PUBLISHED
          ? track.lessons.map((l) => l.id)
          : [],
      )
    const done = await this.doneIds(
      userId,
      roadmaps.flatMap((roadmap) => lessonIds(roadmap.steps)),
    )
    return roadmaps.map(({ steps, ...roadmap }) => {
      const ids = lessonIds(steps)
      return {
        ...roadmap,
        steps: steps.length,
        lessons: ids.length,
        done: ids.filter((id) => done.has(id)).length,
      }
    })
  }

  /** One roadmap: its steps in order, each with its track (when published) and progress. */
  async roadmap(userId: string, slug: string) {
    const roadmap = await this.prisma.studioRoadmap.findFirst({
      where: { slug, ...published },
      select: {
        slug: true,
        title: true,
        summary: true,
        steps: {
          orderBy: { order: 'asc' },
          select: {
            id: true,
            title: true,
            description: true,
            track: {
              select: {
                slug: true,
                title: true,
                category: true,
                status: true,
                lessons: {
                  where: published,
                  orderBy: lessonOrder,
                  select: { id: true, slug: true, title: true, minutes: true },
                },
              },
            },
          },
        },
      },
    })
    if (!roadmap) throw new NotFoundException('Roadmap not found')
    const visible = roadmap.steps.map((step) =>
      step.track?.status === StudioStatus.PUBLISHED ? step.track : null,
    )
    const lessonIds = visible.flatMap(
      (track) => track?.lessons.map((l) => l.id) ?? [],
    )
    const progress = lessonIds.length
      ? await this.prisma.studioProgress.findMany({
          where: { userId, lessonId: { in: lessonIds } },
          select: { lessonId: true, completedAt: true },
        })
      : []
    const stateOf = new Map<string, LessonState>(
      progress.map((row) => [
        row.lessonId,
        row.completedAt ? 'done' : 'started',
      ]),
    )
    return {
      ...roadmap,
      steps: roadmap.steps.map((step, i) => {
        const track = visible[i]
        const lessons =
          track?.lessons.map(({ id, slug, title, minutes }) => ({
            slug,
            title,
            minutes,
            state: stateOf.get(id) ?? 'todo',
          })) ?? []
        return {
          id: step.id,
          title: step.title,
          description: step.description,
          track: track && {
            slug: track.slug,
            title: track.title,
            category: track.category,
            lessons: lessons.length,
            done: lessons.filter((l) => l.state === 'done').length,
            items: lessons,
          },
        }
      }),
    }
  }

  /**
   * The lesson to study next: the first one not finished in the roadmap that holds the track the
   * learner touched last (or in that track alone). Null before the first lesson, or when that
   * roadmap / track is finished.
   */
  private async next(userId: string) {
    const last = await this.prisma.studioProgress.findFirst({
      where: { userId, lesson: { ...published, track: published } },
      orderBy: { updatedAt: 'desc' },
      select: { lesson: { select: { track: { select: { slug: true } } } } },
    })
    if (!last) return null
    const trackSlug = last.lesson.track.slug
    const roadmap = await this.prisma.studioRoadmap.findFirst({
      where: { ...published, steps: { some: { track: { slug: trackSlug } } } },
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      select: { slug: true },
    })
    if (roadmap) {
      const detail = await this.roadmap(userId, roadmap.slug)
      for (const step of detail.steps) {
        const item = step.track?.items.find((i) => i.state !== 'done')
        if (step.track && item)
          return {
            roadmap: { slug: detail.slug, title: detail.title },
            step: step.title,
            track: { slug: step.track.slug, title: step.track.title },
            lesson: {
              slug: item.slug,
              title: item.title,
              minutes: item.minutes,
            },
          }
      }
      return null
    }
    const track = await this.track(userId, trackSlug)
    const lesson = track.lessons.find((l) => !l.done)
    return lesson
      ? {
          roadmap: null,
          step: null,
          track: { slug: track.slug, title: track.title },
          lesson: {
            slug: lesson.slug,
            title: lesson.title,
            minutes: lesson.minutes,
          },
        }
      : null
  }

  /** Study days (business time zone) as a streak: a day with a lesson finished or touched. */
  private async streak(userId: string, now: Date) {
    const rows = await this.prisma.studioProgress.findMany({
      where: { userId, lesson: { ...published, track: published } },
      select: { completedAt: true, updatedAt: true },
    })
    const days = new Set(
      rows.flatMap(({ completedAt, updatedAt }) => [
        toDateKey(updatedAt),
        ...(completedAt ? [toDateKey(completedAt)] : []),
      ]),
    )
    const today = toDateKey(now)
    const last = [...days].sort().at(-1)
    return {
      current: dayStreak(days, now),
      best: longestDayStreak(days),
      studiedToday: days.has(today),
      /** Days since the last study day; null: never studied */
      idleDays: last ? daysBetween(last, today) : null,
      week: Array.from({ length: STREAK_WEEK }, (_, i) => {
        const date = addDaysToKey(today, i - STREAK_WEEK + 1)
        return { date, studied: days.has(date) }
      }),
    }
  }

  /**
   * Studio overview: the lesson to study next, reviews due, the study streak, lessons finished
   * per day and the roadmaps, started ones first.
   */
  async dashboard(userId: string, now = new Date()) {
    const since = activitySince(now)
    const [next, due, streak, completed, tracks, roadmaps] = await Promise.all([
      this.next(userId),
      this.prisma.studioProgress.count({ where: this.dueWhere(userId, now) }),
      this.streak(userId, now),
      this.prisma.studioProgress.findMany({
        where: {
          userId,
          lesson: { ...published, track: published },
          completedAt: { gte: since },
        },
        select: { completedAt: true },
      }),
      this.tracks(userId),
      this.roadmaps(userId),
    ])
    return {
      next,
      review: { due },
      streak,
      lessons: {
        done: tracks.reduce((n, t) => n + t.done, 0),
        total: tracks.reduce((n, t) => n + t.lessons, 0),
      },
      /** Lessons finished per day, the last ACTIVITY_DAYS days, today last */
      activity: dailyCounts(
        completed.map((row) => row.completedAt!),
        ACTIVITY_DAYS,
        now,
      ),
      roadmaps: roadmaps
        .filter((r) => r.lessons)
        .sort((a, b) => Number(b.done > 0) - Number(a.done > 0)),
    }
  }

  /** Finished lessons of the learner whose review is due, among those with a quiz. */
  private dueWhere(userId: string, now: Date): Prisma.StudioProgressWhereInput {
    return {
      userId,
      reviewAt: { lte: now },
      lesson: { ...published, track: published, questions: { some: {} } },
    }
  }

  /**
   * Today's review round: up to REVIEW_BATCH due lessons, longest overdue first, with their quiz
   * questions (answers come back when graded); `upcoming`: when the next one is due if none is.
   */
  async review(userId: string, now = new Date()) {
    const where = this.dueWhere(userId, now)
    const [due, rows, upcoming] = await Promise.all([
      this.prisma.studioProgress.count({ where }),
      this.prisma.studioProgress.findMany({
        where,
        orderBy: { reviewAt: 'asc' },
        take: REVIEW_BATCH,
        select: {
          reviewStage: true,
          lesson: {
            select: {
              id: true,
              slug: true,
              title: true,
              track: { select: { slug: true, title: true } },
              questions: {
                orderBy: { order: 'asc' },
                select: { id: true, prompt: true, choices: true },
              },
            },
          },
        },
      }),
      this.prisma.studioProgress.findFirst({
        where: { ...where, reviewAt: { gt: now } },
        orderBy: { reviewAt: 'asc' },
        select: { reviewAt: true },
      }),
    ])
    return {
      due,
      lessons: rows.map(({ lesson, reviewStage }) => ({
        ...lesson,
        stage: reviewStage,
      })),
      upcoming: upcoming?.reviewAt ?? null,
    }
  }

  /**
   * Grades a review of one lesson's quiz and moves its schedule ({@link nextReview}); the best
   * quiz score and the finish date stay as they are.
   */
  async submitReview(
    userId: string,
    lessonId: string,
    answers: number[],
    now = new Date(),
  ) {
    const { questions } = await this.publishedLesson(lessonId)
    const graded = grade(questions, answers)
    const key = { userId_lessonId: { userId, lessonId } }
    const before = await this.prisma.studioProgress.findUnique({
      where: key,
      select: { completedAt: true, reviewStage: true },
    })
    if (!before?.completedAt)
      throw new BadRequestException('Finish the lesson before reviewing it')
    const schedule = nextReview(before.reviewStage, graded.passed, now)
    // Conditional on the stage read: a double submit moves the schedule once, not twice
    const { count } = await this.prisma.studioProgress.updateMany({
      where: { userId, lessonId, reviewStage: before.reviewStage },
      data: schedule,
    })
    if (!count) throw new ConflictException('This review was already submitted')
    return { ...graded, nextReviewAt: schedule.reviewAt }
  }

  private async publishedLesson(lessonId: string) {
    const lesson = await this.prisma.studioLesson.findFirst({
      where: { id: lessonId, ...published, track: published },
      select: {
        id: true,
        questions: {
          orderBy: { order: 'asc' },
          select: { id: true, answer: true, explanation: true },
        },
      },
    })
    if (!lesson) throw new NotFoundException('Lesson not found')
    return lesson
  }

  /** Marks a lesson finished (or not) by hand; keeps the quiz score. */
  async setDone(userId: string, lessonId: string, done: boolean) {
    await this.publishedLesson(lessonId)
    const where = { userId_lessonId: { userId, lessonId } }
    const before = done
      ? await this.prisma.studioProgress.findUnique({
          where,
          select: { completedAt: true },
        })
      : null
    // Done again keeps the first finish date (activity chart) and its review schedule
    const now = new Date()
    const data = !done
      ? { completedAt: null, reviewStage: 0, reviewAt: null }
      : before?.completedAt
        ? { completedAt: before.completedAt }
        : { completedAt: now, ...nextReview(-1, true, now) }
    return this.prisma.studioProgress.upsert({
      where,
      create: { userId, lessonId, ...data },
      update: data,
    })
  }

  /**
   * Grades a quiz: right or wrong per question with the answer and explanation. Keeps the best
   * score; a passed quiz ({@link PASS_RATIO}) finishes the lesson.
   */
  async submitQuiz(userId: string, lessonId: string, answers: number[]) {
    const { questions } = await this.publishedLesson(lessonId)
    const { score, total, passed, results } = grade(questions, answers)

    const key = { userId_lessonId: { userId, lessonId } }
    const before = await this.prisma.studioProgress.findUnique({ where: key })
    const best =
      before?.quizScore != null &&
      before.quizTotal &&
      before.quizScore / before.quizTotal > score / total
        ? { quizScore: before.quizScore, quizTotal: before.quizTotal }
        : { quizScore: score, quizTotal: total }
    const now = new Date()
    // A quiz passed for the first time finishes the lesson and starts its review schedule
    const finish =
      !before?.completedAt && passed
        ? { completedAt: now, ...nextReview(-1, true, now) }
        : { completedAt: before?.completedAt ?? null }
    const progress = await this.prisma.studioProgress.upsert({
      where: key,
      create: { userId, lessonId, ...finish, ...best },
      update: { ...finish, ...best },
    })
    return {
      score,
      total,
      passed,
      results,
      done: Boolean(progress.completedAt),
    }
  }
}

/** Right or wrong per question with the answer and explanation; passed at {@link PASS_RATIO}. */
function grade(
  questions: { id: string; answer: number; explanation: string }[],
  answers: number[],
) {
  if (!questions.length)
    throw new BadRequestException('This lesson has no quiz')
  if (answers.length !== questions.length)
    throw new BadRequestException(
      `Expected ${questions.length} answers, got ${answers.length}`,
    )
  const results = questions.map((question, i) => ({
    id: question.id,
    chosen: answers[i],
    answer: question.answer,
    correct: answers[i] === question.answer,
    explanation: question.explanation,
  }))
  const score = results.filter((result) => result.correct).length
  const total = questions.length
  return { score, total, passed: quizPassed(score, total), results }
}
