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
import { partLabel, percent } from '@/lib/lingo'
import { type ExamSummary, dashboardQueryOptions } from '@/lib/queries/lingo'

/** The exams one can study, as a switch in the header (shown from two exams up). */
function ExamSwitch({
  exams,
  current,
}: {
  exams: ExamSummary[]
  current: string
}) {
  const open = exams.filter((e) => e.available)
  if (open.length < 2) return null
  return (
    <nav aria-label="Kỳ thi" className="flex flex-wrap gap-2">
      {open.map((exam) => (
        <Link
          key={exam.code}
          href={`/lingo?exam=${exam.code}`}
          aria-current={exam.code === current ? 'page' : undefined}
          className={buttonVariants({
            size: 'sm',
            variant: exam.code === current ? 'default' : 'outline',
          })}
        >
          {exam.name}
        </Link>
      ))}
    </nav>
  )
}

/** Lingo dashboard of one exam: today's work, progress, roadmap, course, weak spots, recent tests. */
export function LingoDashboard({
  exam,
  exams,
}: {
  exam: string
  exams: ExamSummary[]
}) {
  const { data: dash } = useQuery(dashboardQueryOptions(exam))
  if (!dash)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Lingo. Thử tải lại trang.
      </p>
    )

  const name = exams.find((e) => e.code === exam)?.name ?? exam
  const toReview = dash.review.due + dash.review.new
  const { roadmap, lessons, goal } = dash

  return (
    <>
      <DashboardHeader
        title={name}
        description={
          goal.targetScore
            ? `Mục tiêu ${goal.targetScore} điểm${
                goal.examDate ? `, thi ngày ${formatDate(goal.examDate)}` : ''
              }`
            : 'Đặt mục tiêu để theo dõi tiến độ'
        }
      >
        <ExamSwitch exams={exams} current={exam} />
      </DashboardHeader>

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
      </StatGrid>

      <DashboardGrid>
        <Panel title="Câu đã làm mỗi ngày">
          <ActivityChart data={dash.activity} unit="câu" />
        </Panel>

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

        <Panel
          title="Bài học"
          action={{ href: '/lingo/lessons', label: 'Xem tất cả' }}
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
                  href={`/lingo/lessons/${lessons.next.id}`}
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
            <EmptyState>Chưa có bài học cho kỳ thi này.</EmptyState>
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
              Chưa có bài nào. Vào Luyện tập hoặc Đề thi để làm bài đầu tiên.
            </EmptyState>
          )}
        </Panel>
      </DashboardGrid>
    </>
  )
}
