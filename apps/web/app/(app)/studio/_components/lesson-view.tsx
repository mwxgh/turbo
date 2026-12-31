'use client'

import { useRef, useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, CircleCheck } from 'pulsoicon-react'

import { Button, buttonVariants } from '@repo/ui/components/button'
import { Progress } from '@repo/ui/components/progress'

import { Markdown } from '@/components/markdown'
import { withToast } from '@/lib/action-toast'
import { lessonQueryOptions, studioKeys } from '@/lib/queries/studio'
import { donePercent, lessonHref, trackHref } from '@/lib/studio'
import { setLessonDone } from '@/lib/studio-actions'

import { LevelBadge } from './learn-ui'
import { LessonQuiz } from './lesson-quiz'
import { LessonToc } from './lesson-toc'
import { duration } from './roadmap-view'

/**
 * One lesson: where it sits in its track, the Markdown with a contents list beside it, the quiz,
 * then one button to finish it and go on.
 */
export function LessonView({
  track,
  lesson: slug,
}: {
  track: string
  lesson: string
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const article = useRef<HTMLElement>(null)
  const { data: lesson } = useQuery(lessonQueryOptions(track, slug))
  const [pending, setPending] = useState(false)
  if (!lesson) return <p className="text-muted-foreground">Đang tải bài…</p>
  const nextHref =
    lesson.next && lessonHref(lesson.track.slug, lesson.next.slug)

  async function setDone(done: boolean, thenNext = false) {
    setPending(true)
    const res = await withToast(setLessonDone(lesson!.id, done), {
      success: done
        ? 'Đã học xong, sẽ nhắc ôn lại vào ngày mai'
        : 'Đã bỏ đánh dấu',
      error: 'Không lưu được',
    })
    if (!res.errors) {
      await queryClient.invalidateQueries({ queryKey: studioKeys.learn })
      if (thenNext && nextHref) router.push(nextHref)
    }
    setPending(false)
  }

  return (
    <>
      <header className="flex flex-col gap-3">
        <Link
          href={trackHref(lesson.track.slug)}
          className="flex w-fit items-center gap-1.5 rounded-sm text-sm
            text-muted-foreground outline-none hover:text-foreground
            focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {lesson.track.title}
        </Link>
        <div className="flex max-w-md items-center gap-3">
          <Progress
            value={donePercent(lesson.position, lesson.count)}
            aria-label={`Bài ${lesson.position} trên ${lesson.count}`}
            className="flex-1"
          />
          <span className="text-xs text-muted-foreground tabular-nums">
            Bài {lesson.position}/{lesson.count}
            {lesson.minutesLeft > 0 && ` · còn ${duration(lesson.minutesLeft)}`}
          </span>
        </div>
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          {lesson.title}
        </h1>
        {lesson.summary && (
          <p className="text-pretty text-muted-foreground">{lesson.summary}</p>
        )}
        <p
          className="flex flex-wrap items-center gap-3 text-sm
            text-muted-foreground"
        >
          <LevelBadge level={lesson.level} />
          <span className="tabular-nums">{lesson.minutes} phút</span>
          {lesson.done && (
            <span
              className="flex items-center gap-1 text-emerald-700
                dark:text-emerald-300"
            >
              <Check aria-hidden className="size-4" />
              Đã học xong
            </span>
          )}
        </p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <article ref={article}>
            <Markdown>{lesson.content}</Markdown>
          </article>

          <LessonQuiz key={lesson.id} lesson={lesson} />

          <div className="flex flex-wrap items-center gap-3 border-t pt-6">
            {lesson.done ? (
              <>
                {nextHref && (
                  <Link href={nextHref} className={buttonVariants()}>
                    Bài tiếp: {lesson.next!.title}
                    <ArrowRight aria-hidden />
                  </Link>
                )}
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() => void setDone(false)}
                >
                  Bỏ đánh dấu đã học
                </Button>
              </>
            ) : (
              <Button
                disabled={pending}
                onClick={() => void setDone(true, true)}
              >
                <CircleCheck aria-hidden />
                {nextHref ? 'Xong, sang bài tiếp' : 'Đánh dấu đã học xong'}
              </Button>
            )}
            {lesson.previous && (
              <Link
                href={lessonHref(lesson.track.slug, lesson.previous.slug)}
                className="ml-auto flex items-center gap-1.5 rounded-sm text-sm
                  text-muted-foreground outline-none hover:text-foreground
                  focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ArrowLeft aria-hidden className="size-4" />
                {lesson.previous.title}
              </Link>
            )}
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <LessonToc article={article} content={lesson.content} />
          </div>
        </aside>
      </div>
    </>
  )
}
