'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { Progress } from '@repo/ui/components/progress'
import { toast } from '@repo/ui/components/sonner'
import { daysBetween, toDateKey } from '@repo/utils'

import { todayKey } from '@/lib/planner'
import { reviewQueryOptions, studioKeys } from '@/lib/queries/studio'
import { donePercent, lessonHref } from '@/lib/studio'
import { submitReview } from '@/lib/studio-actions'

import { Empty, PageHeading } from './learn-ui'
import { QuizForm } from './quiz-form'

const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  })

/**
 * Today's review round: the quiz of each lesson due, one lesson at a time. A pass pushes the next
 * review further out, a miss brings it back tomorrow; the next round loads when this one ends.
 */
export function ReviewView() {
  const queryClient = useQueryClient()
  const { data: review } = useQuery(reviewQueryOptions())
  const [index, setIndex] = useState(0)
  /** Days until each graded lesson comes back */
  const [next, setNext] = useState<Record<string, number>>({})

  const heading = (
    <PageHeading title="Ôn tập">
      <p>
        Bài đã học được hỏi lại sau 1, 3, 7, 14, 30 rồi 60 ngày. Trả lời đúng
        thì lần sau xa hơn, sai thì mai hỏi lại.
      </p>
    </PageHeading>
  )
  if (!review)
    return (
      <>
        {heading}
        <p className="text-muted-foreground">Đang tải…</p>
      </>
    )

  const lesson = review.lessons[index]
  if (!lesson)
    return (
      <>
        {heading}
        <Empty>
          Hôm nay không còn bài nào cần ôn.
          {review.upcoming && (
            <> Lần ôn tới: {dayLabel(review.upcoming)}.</>
          )}{' '}
          <Link
            href="/studio"
            className="font-medium underline underline-offset-4"
          >
            Về Tổng quan
          </Link>
        </Empty>
      </>
    )

  const last = index === review.lessons.length - 1
  async function finishRound() {
    setIndex(0)
    setNext({})
    await queryClient.invalidateQueries({ queryKey: studioKeys.learn })
  }

  return (
    <>
      {heading}
      <div className="flex max-w-md items-center gap-3">
        <Progress
          value={donePercent(index, review.lessons.length)}
          aria-label={`Bài ${index + 1} trên ${review.lessons.length} của lượt này`}
          className="flex-1"
        />
        <span className="text-xs text-muted-foreground tabular-nums">
          Bài {index + 1}/{review.lessons.length}
          {review.due > review.lessons.length && ` · ${review.due} bài đến hạn`}
        </span>
      </div>

      <p className="text-sm text-muted-foreground">
        {lesson.track.title} ·{' '}
        <Link
          href={lessonHref(lesson.track.slug, lesson.slug)}
          className="font-medium text-foreground underline-offset-4
            hover:underline"
        >
          {lesson.title}
        </Link>
      </p>

      <QuizForm
        key={lesson.id}
        id="review-heading"
        title={lesson.title}
        hint={`${lesson.questions.length} câu`}
        questions={lesson.questions}
        retry={false}
        submit={async (answers) => {
          try {
            const res = await submitReview(lesson.id, answers)
            if (!res.data) {
              toast.error('Không lưu được bài ôn', {
                description: res.errors?.join(' · '),
              })
              return null
            }
            // Calendar days in Vietnam: the review is due from the start of that day
            const days = Math.max(
              1,
              daysBetween(todayKey(), toDateKey(res.data.nextReviewAt)),
            )
            setNext((prev) => ({ ...prev, [lesson.id]: days }))
            // The round itself stays as loaded until it ends
            await queryClient.invalidateQueries({
              queryKey: studioKeys.dashboard(),
            })
            return res.data
          } catch {
            toast.error('Không kết nối được máy chủ')
            return null
          }
        }}
        result={(result) => {
          const days = next[lesson.id]
          return (
            <>
              <p
                role="status"
                className="flex items-center gap-1.5 text-sm font-medium"
              >
                {result.passed && (
                  <Check
                    aria-hidden
                    className="size-4 text-emerald-600 dark:text-emerald-400"
                  />
                )}
                {result.passed
                  ? `Nhớ tốt. Hỏi lại sau ${days} ngày.`
                  : 'Chưa chắc lắm. Mai hỏi lại bài này.'}
              </p>
              <Button
                onClick={() =>
                  last ? void finishRound() : setIndex((i) => i + 1)
                }
              >
                {last ? 'Xong lượt này' : 'Bài tiếp'}
                <ArrowRight aria-hidden />
              </Button>
            </>
          )
        }}
      />
    </>
  )
}
