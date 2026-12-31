'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck, Flame, Layers, Target } from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'
import { formatDate } from '@repo/utils'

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
import { GoalForm } from '@/components/goal-form'
import { dailyHref, lessonsHref, partLabel, percent } from '@/lib/lingo'
import { dashboardQueryOptions } from '@/lib/queries/lingo'

/** Lingo dashboard of one exam: today's work, progress, roadmap, course, weak spots, recent tests. */
export function LingoDashboard({ exam, name }: { exam: string; name: string }) {
  const { data: dash } = useQuery(dashboardQueryOptions(exam))
  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Lingo. Thử tải lại trang.
      </p>
    )

  const toReview = dash.review.due + dash.review.new
  const { roadmap, lessons, goal, daily } = dash

  return (
    <>
      <DashboardHeader
        title={name}
        description={
          !roadmap
            ? 'Mỗi ngày một bài ngắn: từ vựng, ngữ pháp, nghe và đọc'
            : goal.targetScore
              ? `Mục tiêu ${goal.targetScore} điểm${
                  goal.examDate ? `, thi ngày ${formatDate(goal.examDate)}` : ''
                }`
              : 'Đặt mục tiêu để theo dõi tiến độ'
        }
      />

      {daily && daily.total > 0 && (
        <section
          aria-labelledby="daily-heading"
          className="flex flex-wrap items-center justify-between gap-4
            rounded-xl border bg-card p-5 shadow-xs"
        >
          <div className="flex flex-col gap-1">
            <h2 id="daily-heading" className="text-lg font-medium">
              Buổi học hôm nay
            </h2>
            <p className="text-sm text-muted-foreground">
              {daily.done === daily.total
                ? 'Đã xong. Hẹn bạn ngày mai.'
                : `Khoảng 15 phút · xong ${daily.done}/${daily.total} phần`}
            </p>
          </div>
          <Link
            href={dailyHref(exam)}
            className={buttonVariants({
              variant: daily.done === daily.total ? 'outline' : 'default',
            })}
          >
            {daily.done === daily.total
              ? 'Xem lại'
              : daily.done
                ? 'Học tiếp'
                : 'Bắt đầu'}
          </Link>
        </section>
      )}

      <StatGrid label="Hôm nay">
        <StatCard
          icon={Layers}
          label="Thẻ cần ôn hôm nay"
          value={toReview}
          hint={`${dash.review.due} đến hạn · ${dash.review.new} mới`}
        >
          <Link
            href={`/lingo/review?exam=${exam}`}
            className={buttonVariants({
              size: 'sm',
              variant: toReview ? 'default' : 'outline',
              className: 'self-start',
            })}
          >
            {toReview ? 'Ôn ngay' : 'Xem bộ thẻ'}
          </Link>
        </StatCard>
        <StatCard
          icon={Flame}
          label="Chuỗi ngày học"
          value={dash.streak}
          hint="ngày"
        />
        <StatCard
          icon={BookOpenCheck}
          label="Độ chính xác"
          value={dash.totals.answered ? percent(dash.totals.accuracy) : '–'}
          hint={`${dash.totals.answered} câu gần nhất`}
          href="/lingo/history"
        />
        {roadmap ? (
          <StatCard
            icon={Target}
            label="Điểm dự đoán"
            value={roadmap.estimate ?? '–'}
            hint={
              goal.targetScore
                ? `/ mục tiêu ${goal.targetScore}`
                : 'chưa đặt mục tiêu'
            }
          >
            <GoalForm exam={exam} goal={goal} />
          </StatCard>
        ) : (
          <StatCard
            icon={Target}
            label="Từ mới mỗi ngày"
            value={goal.newCardsPerDay}
            hint="từ"
          >
            <GoalForm exam={exam} goal={goal} scored={false} />
          </StatCard>
        )}
      </StatGrid>

      <DashboardGrid>
        <Panel title="Câu đã làm mỗi ngày">
          <ActivityChart data={dash.activity} unit="câu" />
        </Panel>

        {roadmap && (
          <Panel
            title="Lộ trình"
            action={{ href: '/lingo/roadmap', label: 'Xem lộ trình' }}
          >
            {roadmap.stage ? (
              <div className="flex flex-col gap-3">
                <ProgressRow
                  label={roadmap.stage.title}
                  value={roadmap.stage.progress}
                  detail={percent(roadmap.stage.progress)}
                  href="/lingo/roadmap"
                />
                <p className="text-sm text-pretty text-muted-foreground">
                  {roadmap.stage.goal}
                </p>
                {roadmap.week && (
                  <p className="text-sm">
                    Tuần {roadmap.week.week}: {roadmap.week.title}
                  </p>
                )}
              </div>
            ) : (
              <EmptyState>
                Làm bài kiểm tra đầu vào ở trang Lộ trình để có kế hoạch học.
              </EmptyState>
            )}
          </Panel>
        )}

        <Panel
          title="Bài học"
          action={{ href: lessonsHref(exam), label: 'Xem tất cả' }}
        >
          {lessons.total ? (
            <div className="flex flex-col gap-3">
              <ProgressRow
                label="Bài đã nắm"
                value={lessons.done / lessons.total}
                detail={`${lessons.done}/${lessons.total} bài`}
              />
              {lessons.next && (
                <Link
                  href={lessonsHref(exam, lessons.next.id)}
                  className={cn(
                    buttonVariants({ variant: 'outline', size: 'sm' }),
                    'self-start',
                  )}
                >
                  Học tiếp: {lessons.next.title}
                </Link>
              )}
            </div>
          ) : (
            <EmptyState>Chưa có bài học cho khoá này.</EmptyState>
          )}
        </Panel>

        <Panel title="Điểm yếu">
          {dash.weakTags.length ? (
            <div className="flex flex-col gap-2">
              {dash.weakTags.map((tag) => (
                <ProgressRow
                  key={tag.tag}
                  label={tag.label}
                  value={tag.accuracy}
                  detail={`${tag.correct}/${tag.total} · ${percent(tag.accuracy)}`}
                />
              ))}
            </div>
          ) : (
            <EmptyState>
              Làm thêm vài bài (mỗi kỹ năng từ 3 câu) để thấy điểm yếu.
            </EmptyState>
          )}
        </Panel>

        <Panel
          title="Bài gần đây"
          action={{ href: '/lingo/history', label: 'Lịch sử' }}
          wide
        >
          {dash.recentAttempts.length ? (
            <ul className="-mx-2 flex flex-col">
              {dash.recentAttempts.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/lingo/attempts/${a.id}`}
                    className="flex items-center justify-between gap-3
                      rounded-lg px-2 py-2 text-sm transition-colors
                      outline-none hover:bg-muted/50 focus-visible:ring-3
                      focus-visible:ring-ring/50"
                  >
                    <span>
                      {a.parts.map(partLabel).join(', ')}
                      <span className="text-muted-foreground">
                        {' · '}
                        {formatDate(a.submittedAt)}
                      </span>
                    </span>
                    <span
                      className="font-mono text-muted-foreground tabular-nums"
                    >
                      {a.correct ?? 0}/{a.total}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              Chưa có bài nào. Vào Luyện tập để làm bài đầu tiên.
            </EmptyState>
          )}
        </Panel>
      </DashboardGrid>
    </>
  )
}
