'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Flame,
  RotateCcw,
  Route,
} from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import {
  ActivityChart,
  DashboardGrid,
  DashboardHeader,
  EmptyState,
  Panel,
  ProgressRow,
  StatCard,
  StatGrid,
} from '@/components/dashboard'
import {
  type StudioDashboard,
  dashboardQueryOptions,
} from '@/lib/queries/studio'
import { lessonHref } from '@/lib/studio'

/** Studio overview: the next lesson up front, then reviews, streak and roadmaps. */
export function OverviewView() {
  const { data: dash } = useQuery(dashboardQueryOptions())
  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Studio. Thử tải lại trang.
      </p>
    )
  const { streak, review, lessons } = dash

  return (
    <>
      <DashboardHeader
        title="Studio"
        description="Học lập trình theo lộ trình: mỗi ngày một bài, rồi ôn lại đúng lúc sắp quên."
      />

      <NextLesson dash={dash} />

      <StatGrid label="Tiến độ">
        <StatCard
          icon={RotateCcw}
          label="Cần ôn hôm nay"
          value={review.due}
          hint={review.due ? 'bài · bấm để ôn' : 'bài · đã ôn hết'}
          href="/studio/review"
        />
        <StatCard
          icon={Flame}
          label="Chuỗi ngày học"
          value={streak.current}
          hint={`ngày · dài nhất ${streak.best}`}
        >
          <ol aria-label="7 ngày gần đây" className="flex gap-1">
            {streak.week.map((day) => (
              <li
                key={day.date}
                title={day.date}
                aria-label={`${day.date}: ${day.studied ? 'có học' : 'không học'}`}
                className={cn(
                  'h-1.5 flex-1 rounded-full',
                  day.studied ? 'bg-emerald-500' : 'bg-muted',
                )}
              />
            ))}
          </ol>
        </StatCard>
        <StatCard
          icon={CalendarCheck}
          label="Hôm nay"
          value={streak.studiedToday ? 'Đã học' : 'Chưa học'}
          hint={
            streak.studiedToday
              ? 'giữ được chuỗi rồi'
              : streak.idleDays
                ? `nghỉ ${streak.idleDays} ngày`
                : 'một bài là đủ'
          }
        />
        <StatCard
          icon={BookOpen}
          label="Bài đã học"
          value={lessons.done}
          hint={`/ ${lessons.total} bài`}
          href="/studio/library"
        />
      </StatGrid>

      <DashboardGrid>
        <Panel
          title="Lộ trình của bạn"
          action={{ href: '/studio/roadmaps', label: 'Xem tất cả' }}
        >
          {dash.roadmaps.length ? (
            <div className="flex flex-col gap-2">
              {dash.roadmaps.map((roadmap) => (
                <ProgressRow
                  key={roadmap.slug}
                  label={roadmap.title}
                  value={roadmap.lessons ? roadmap.done / roadmap.lessons : 0}
                  detail={`${roadmap.done}/${roadmap.lessons} bài`}
                  href={`/studio/roadmaps/${roadmap.slug}`}
                />
              ))}
            </div>
          ) : (
            <EmptyState>Chưa có lộ trình nào.</EmptyState>
          )}
        </Panel>
        <Panel title="Bài xong mỗi ngày">
          <ActivityChart data={dash.activity} unit="bài" />
        </Panel>
      </DashboardGrid>
    </>
  )
}

/** The one thing to do next: continue the roadmap, or pick one to start. */
function NextLesson({ dash }: { dash: StudioDashboard }) {
  const { next } = dash
  if (!next)
    return (
      <section
        aria-labelledby="next-heading"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-6 shadow-xs"
      >
        <div className="flex flex-col gap-1">
          <h2 id="next-heading" className="text-xl font-medium">
            {dash.lessons.done ? 'Chọn chặng tiếp theo' : 'Bắt đầu từ đâu?'}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            Chọn một lộ trình: các bước đã xếp sẵn theo thứ tự, Studio sẽ nhớ
            bạn đang ở đâu.
          </p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-3">
          {dash.roadmaps.slice(0, 3).map((roadmap) => (
            <li key={roadmap.slug} className="flex [&>a]:flex-1">
              <Link
                href={`/studio/roadmaps/${roadmap.slug}`}
                className="flex items-center gap-2 rounded-lg border px-3 py-2.5
                  text-sm font-medium transition-colors outline-none
                  hover:bg-muted/50 focus-visible:ring-3
                  focus-visible:ring-ring/50"
              >
                <Route aria-hidden className="size-4 text-muted-foreground" />
                {roadmap.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    )

  const where = [next.roadmap?.title, next.step ?? next.track.title]
    .filter(Boolean)
    .join(' · ')
  return (
    <section
      aria-labelledby="next-heading"
      className="flex flex-col gap-4 rounded-2xl border border-emerald-600/30
        bg-emerald-500/5 p-6 shadow-xs sm:flex-row sm:items-center
        dark:border-emerald-400/30"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm text-emerald-700 dark:text-emerald-300">
          Học tiếp · {where}
        </p>
        <h2 id="next-heading" className="text-2xl font-medium text-balance">
          {next.lesson.title}
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {next.track.title} · khoảng {next.lesson.minutes} phút
        </p>
      </div>
      <Link
        href={lessonHref(next.track.slug, next.lesson.slug)}
        className={buttonVariants({ size: 'lg' })}
      >
        Học bài này
        <ArrowRight aria-hidden />
      </Link>
    </section>
  )
}
