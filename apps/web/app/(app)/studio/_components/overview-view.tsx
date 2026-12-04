'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  Check,
  Flame,
  Layers,
  Route,
} from 'pulsoicon-react'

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
import { dashboardQueryOptions, gardenQueryOptions } from '@/lib/queries/studio'
import { lessonHref } from '@/lib/studio'

import { GardenView } from './garden-view'

/** Studio dashboard: totals, the garden, lessons per day, lessons to continue, roadmaps. */
export function OverviewView() {
  const { data: dash } = useQuery(dashboardQueryOptions())
  const { data: garden } = useQuery(gardenQueryOptions())
  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Studio. Thử tải lại trang.
      </p>
    )
  const { lessons, tracks, roadmaps } = dash.totals

  return (
    <>
      <DashboardHeader
        title="Studio"
        description="Học lập trình theo lộ trình: ngôn ngữ, framework, design pattern và kiến thức nền tảng."
      />

      <StatGrid label="Tiến độ">
        <StatCard
          icon={BookOpen}
          label="Bài đã học"
          value={lessons.done}
          hint={`/ ${lessons.total} bài`}
        />
        <StatCard
          icon={Layers}
          label="Chủ đề hoàn thành"
          value={tracks.done}
          hint={`/ ${tracks.total}`}
        />
        <StatCard
          icon={Route}
          label="Lộ trình hoàn thành"
          value={roadmaps.done}
          hint={`/ ${roadmaps.total}`}
          href="/studio/roadmaps"
        />
        <StatCard
          icon={Flame}
          label="Chuỗi ngày học"
          value={garden?.streak.current ?? 0}
          hint={garden ? `ngày · dài nhất ${garden.streak.best}` : 'ngày'}
        />
      </StatGrid>

      <GardenView />

      <DashboardGrid>
        <Panel title="Bài hoàn thành mỗi ngày">
          <ActivityChart data={dash.activity} unit="bài" />
        </Panel>

        <Panel title="Học tiếp">
          {dash.recent.length ? (
            <ul className="-mx-2 flex flex-col">
              {dash.recent.map((lesson) => (
                <li key={`${lesson.track.slug}/${lesson.slug}`}>
                  <Link
                    href={lessonHref(lesson.track.slug, lesson.slug)}
                    className="flex items-center gap-3 rounded-lg px-2 py-2
                      text-sm transition-colors outline-none hover:bg-muted/50
                      focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">
                        {lesson.title}
                      </span>
                      <span className="text-muted-foreground">
                        {lesson.track.title}
                      </span>
                    </span>
                    {lesson.done ? (
                      <span
                        className="flex items-center gap-1
                          text-muted-foreground"
                      >
                        <Check aria-hidden className="size-4" />
                        Đã xong
                      </span>
                    ) : (
                      <ArrowRight
                        aria-hidden
                        className="size-4 text-muted-foreground"
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              Chưa học bài nào. Chọn một lộ trình hoặc chủ đề ở menu bên trái để
              bắt đầu.
            </EmptyState>
          )}
        </Panel>

        {dash.roadmaps.length > 0 && (
          <Panel
            title="Lộ trình"
            action={{ href: '/studio/roadmaps', label: 'Xem tất cả' }}
            wide
          >
            <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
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
          </Panel>
        )}
      </DashboardGrid>
    </>
  )
}
