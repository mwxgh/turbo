'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Circle,
  CircleCheck,
  CircleDot,
  MapPin,
  type PulsoIcon,
} from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import {
  type LessonState,
  type RoadmapStep,
  roadmapQueryOptions,
  roadmapsQueryOptions,
} from '@/lib/queries/studio'
import { categoryOf, lessonHref, trackHref } from '@/lib/studio'

import { DoneBar, Empty, PageHeading } from './learn-ui'

/** "1 giờ 20 phút" / "45 phút". */
export function duration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h ? `${h} giờ${m ? ` ${m} phút` : ''}` : `${m} phút`
}

export function RoadmapList() {
  const { data: roadmaps } = useQuery(roadmapsQueryOptions())
  return (
    <>
      <PageHeading title="Lộ trình">
        <p>
          Mỗi lộ trình là các chủ đề xếp theo thứ tự nên học. Chọn một cái và đi
          từng bước, Studio nhớ bạn đang ở đâu.
        </p>
      </PageHeading>
      {!roadmaps ? (
        <p className="text-muted-foreground">Đang tải…</p>
      ) : roadmaps.length ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {roadmaps.map((roadmap) => {
            const finished =
              roadmap.lessons > 0 && roadmap.done === roadmap.lessons
            return (
              <li key={roadmap.slug} className="flex [&>a]:flex-1">
                <Link
                  href={`/studio/roadmaps/${roadmap.slug}`}
                  className="group flex flex-col gap-3 rounded-xl border bg-card
                    p-5 shadow-xs transition-colors outline-none
                    hover:bg-muted/40 focus-visible:ring-3
                    focus-visible:ring-ring/50"
                >
                  <span className="text-lg font-medium">{roadmap.title}</span>
                  <span className="text-sm text-pretty text-muted-foreground">
                    {roadmap.summary}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {roadmap.steps} bước · {roadmap.lessons} bài
                  </span>
                  <DoneBar done={roadmap.done} total={roadmap.lessons} />
                  <span
                    className="mt-auto flex items-center gap-1 text-sm
                      font-medium"
                  >
                    {finished
                      ? 'Đã xong'
                      : roadmap.done
                        ? 'Tiếp tục'
                        : 'Bắt đầu'}
                    <ArrowRight
                      aria-hidden
                      className="size-4 transition-transform
                        group-hover:translate-x-0.5
                        motion-reduce:transition-none"
                    />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>Chưa có lộ trình nào.</Empty>
      )}
    </>
  )
}

const STATES: Record<
  LessonState,
  { label: string; icon: PulsoIcon; tint: string }
> = {
  done: {
    label: 'Đã xong',
    icon: CircleCheck,
    tint: 'text-emerald-600 dark:text-emerald-400',
  },
  started: {
    label: 'Đang học',
    icon: CircleDot,
    tint: 'text-amber-600 dark:text-amber-400',
  },
  todo: { label: 'Chưa học', icon: Circle, tint: 'text-muted-foreground' },
}

/** A step is done when every lesson is, started once any lesson is touched. */
export function stepState(step: RoadmapStep): LessonState {
  const items = step.track?.items ?? []
  if (items.length && items.every((item) => item.state === 'done'))
    return 'done'
  return items.some((item) => item.state !== 'todo') ? 'started' : 'todo'
}

/**
 * A roadmap as a numbered path: finished steps fold away, the step the learner is on opens with
 * its lessons and a "you are here" mark, and one button leads to the next lesson.
 */
export function RoadmapView({ slug }: { slug: string }) {
  const { data: roadmap } = useQuery(roadmapQueryOptions(slug))
  if (!roadmap) return <p className="text-muted-foreground">Đang tải…</p>
  const items = roadmap.steps.flatMap((s) =>
    (s.track?.items ?? []).map((item) => ({ step: s, item })),
  )
  const done = items.filter(({ item }) => item.state === 'done').length
  const left = items
    .filter(({ item }) => item.state !== 'done')
    .reduce((n, { item }) => n + item.minutes, 0)
  const next = items.find(({ item }) => item.state !== 'done')
  const current = next?.step.id

  return (
    <>
      <div className="flex flex-col gap-3">
        <Link
          href="/studio/roadmaps"
          className="flex w-fit items-center gap-1.5 rounded-sm text-sm
            text-muted-foreground outline-none hover:text-foreground
            focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Lộ trình
        </Link>
        <PageHeading title={`Lộ trình ${roadmap.title}`}>
          <p>{roadmap.summary}</p>
        </PageHeading>
        <DoneBar done={done} total={items.length} className="max-w-sm" />
        <p className="text-sm text-muted-foreground tabular-nums">
          {roadmap.steps.length} bước ·{' '}
          {next ? `còn khoảng ${duration(left)}` : 'đã đi hết lộ trình'}
        </p>
        {next?.step.track && (
          <Link
            href={lessonHref(next.step.track.slug, next.item.slug)}
            className={cn(buttonVariants(), 'w-fit')}
          >
            {done ? 'Học tiếp' : 'Bắt đầu'}: {next.item.title}
            <ArrowRight aria-hidden />
          </Link>
        )}
      </div>

      <ol aria-label="Các bước" className="flex flex-col">
        {roadmap.steps.map((step, i) => (
          <Step
            key={step.id}
            step={step}
            number={i + 1}
            here={step.id === current}
            last={i === roadmap.steps.length - 1}
          />
        ))}
      </ol>
    </>
  )
}

function Step({
  step,
  number,
  here,
  last,
}: {
  step: RoadmapStep
  number: number
  here: boolean
  last: boolean
}) {
  const state = stepState(step)
  const track = step.track
  const left = (track?.items ?? [])
    .filter((item) => item.state !== 'done')
    .reduce((n, item) => n + item.minutes, 0)

  return (
    <li
      aria-current={here ? 'step' : undefined}
      className="relative flex gap-4 pb-6 last:pb-0"
    >
      {!last && (
        <span
          aria-hidden
          className={cn(
            'absolute top-9 bottom-0 left-4 w-0.5 -translate-x-1/2',
            state === 'done' ? 'bg-emerald-500/60' : 'bg-border',
          )}
        />
      )}
      <span
        aria-hidden
        className={cn(
          `relative z-10 flex size-8 shrink-0 items-center justify-center
          rounded-full border-2 text-sm font-medium tabular-nums`,
          state === 'done'
            ? `border-emerald-600 bg-emerald-600 text-white
              dark:border-emerald-500 dark:bg-emerald-500`
            : here
              ? 'border-primary bg-primary text-primary-foreground'
              : 'bg-background text-muted-foreground',
        )}
      >
        {state === 'done' ? <Check className="size-4" /> : number}
      </span>

      <details
        open={here}
        className={cn(
          'group min-w-0 flex-1 rounded-xl border bg-card shadow-xs',
          here && 'border-primary/40 ring-3 ring-primary/10',
          !track && 'border-dashed bg-muted/40',
        )}
      >
        <summary
          className="flex cursor-pointer list-none items-start gap-3 rounded-xl
            p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50
            [&::-webkit-details-marker]:hidden"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center gap-2">
              <span role="heading" aria-level={2} className="font-medium">
                {step.title}
              </span>
              {here && (
                <span
                  className="flex items-center gap-1 rounded-full bg-primary
                    px-2 py-0.5 text-xs font-medium text-primary-foreground"
                >
                  <MapPin aria-hidden className="size-3" />
                  Bạn đang ở đây
                </span>
              )}
            </span>
            {step.description && (
              <span className="text-sm text-pretty text-muted-foreground">
                {step.description}
              </span>
            )}
            <span className="text-xs text-muted-foreground tabular-nums">
              {track
                ? `${categoryOf(track.category).label} · ${track.done}/${track.lessons} bài${
                    left ? ` · còn ${duration(left)}` : ''
                  }`
                : 'Chưa có bài cho bước này'}
            </span>
          </span>
          {track && (
            <ChevronDown
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground
                transition-transform group-open:rotate-180
                motion-reduce:transition-none"
            />
          )}
        </summary>

        {track && (
          <div className="flex flex-col gap-1 border-t px-2 py-2">
            <ol className="flex flex-col">
              {track.items.map((item) => {
                const { icon: Icon, tint, label } = STATES[item.state]
                return (
                  <li key={item.slug}>
                    <Link
                      href={lessonHref(track.slug, item.slug)}
                      className="flex items-center gap-3 rounded-lg px-2 py-2
                        text-sm transition-colors outline-none hover:bg-muted/50
                        focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <Icon
                        aria-label={label}
                        className={cn('size-4 shrink-0', tint)}
                      />
                      <span
                        className={cn(
                          'min-w-0 flex-1',
                          item.state === 'done' && 'text-muted-foreground',
                        )}
                      >
                        {item.title}
                      </span>
                      <span
                        className="text-xs text-muted-foreground tabular-nums"
                      >
                        {item.minutes} phút
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
            <Link
              href={trackHref(track.slug)}
              className="w-fit rounded-sm px-2 py-1 text-xs
                text-muted-foreground underline-offset-4 outline-none
                hover:text-foreground hover:underline focus-visible:ring-3
                focus-visible:ring-ring/50"
            >
              Xem chủ đề {track.title}
            </Link>
          </div>
        )}
      </details>
    </li>
  )
}
