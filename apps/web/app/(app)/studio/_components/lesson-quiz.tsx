'use client'

import Link from 'next/link'

import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight } from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'

import type { LessonDetail } from '@/lib/queries/studio'
import { studioKeys } from '@/lib/queries/studio'
import { lessonHref } from '@/lib/studio'
import { submitQuiz } from '@/lib/studio-actions'

import { QuizForm } from './quiz-form'

/** End-of-lesson quiz: passing it finishes the lesson and leads on to the next one. */
export function LessonQuiz({ lesson }: { lesson: LessonDetail }) {
  const queryClient = useQueryClient()
  if (!lesson.questions.length) return null
  const next = lesson.next

  return (
    <QuizForm
      id="quiz-heading"
      title="Kiểm tra nhanh"
      hint={
        lesson.quizTotal !== null
          ? `Điểm cao nhất ${lesson.quizScore}/${lesson.quizTotal}`
          : `${lesson.questions.length} câu, đúng từ 70% là xong bài`
      }
      questions={lesson.questions}
      submit={async (answers) => {
        try {
          const res = await submitQuiz(lesson.id, answers)
          if (!res.data) {
            toast.error('Không nộp được bài', {
              description: res.errors?.join(' · '),
            })
            return null
          }
          if (res.data.passed)
            toast.success('Đạt! Bài học đã xong, sẽ nhắc ôn lại vào ngày mai')
          await queryClient.invalidateQueries({ queryKey: studioKeys.learn })
          return res.data
        } catch {
          toast.error('Không kết nối được máy chủ')
          return null
        }
      }}
      result={(result) =>
        result.passed ? (
          <>
            <p
              role="status"
              className="text-sm font-medium text-emerald-700
                dark:text-emerald-300"
            >
              Đạt yêu cầu.
            </p>
            {next && (
              <Link
                href={lessonHref(lesson.track.slug, next.slug)}
                className={buttonVariants()}
              >
                Bài tiếp: {next.title}
                <ArrowRight aria-hidden />
              </Link>
            )}
          </>
        ) : (
          <p
            role="status"
            className="text-sm font-medium text-muted-foreground"
          >
            Chưa đạt 70%. Đọc lại phần giải thích rồi thử lại nhé.
          </p>
        )
      }
    />
  )
}
