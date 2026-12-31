'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ClipboardList } from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'

import { examQueryOptions } from '@/lib/queries/lingo'

import { QuickPractice } from './quick-practice'

/** Practice of one exam: quick practice by part, and the way to the full tests. The stats live on the dashboard (/lingo). */
export function PracticeView({
  exam,
  isAdmin,
}: {
  exam: string
  isAdmin: boolean
}) {
  const { data: spec } = useQuery(examQueryOptions(exam))
  if (!spec)
    return (
      <p role="status" className="text-muted-foreground">
        Không tải được dữ liệu Lingo. Thử tải lại trang.
      </p>
    )

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          Luyện tập {spec.name}
        </h1>
        <p className="text-muted-foreground">
          {spec.kind === 'EXAM'
            ? 'Luyện nhanh từng Part, hoặc thi thử theo đề có giờ.'
            : 'Luyện nhanh từng kỹ năng: ngữ pháp, nghe, đọc.'}
        </p>
      </div>

      {spec.kind === 'EXAM' && (
        <section
          aria-labelledby="tests-cta-heading"
          className="flex flex-wrap items-center justify-between gap-4
            rounded-xl border bg-card p-5 shadow-xs"
        >
          <div className="flex flex-col gap-1">
            <h2 id="tests-cta-heading" className="font-medium">
              Thi thử theo đề
            </h2>
            <p className="text-sm text-muted-foreground">
              Full test và mini test có giờ, điểm quy đổi, hoặc luyện từng Part
              của một đề.
            </p>
          </div>
          <Link
            href={`/lingo/${exam}/tests`}
            className={buttonVariants({ variant: 'outline' })}
          >
            <ClipboardList aria-hidden="true" />
            Thư viện đề
          </Link>
        </section>
      )}

      <QuickPractice exam={exam} spec={spec} isAdmin={isAdmin} />
    </>
  )
}
