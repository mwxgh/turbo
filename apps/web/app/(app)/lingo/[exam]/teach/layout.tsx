import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { apiFetch } from '@/lib/api'
import { currentUser } from '@/lib/current-user'
import type { ExamSummary } from '@/lib/queries/lingo'

export const metadata: Metadata = { title: 'Lingo · Khu ra đề' }

/**
 * Teacher pages of one course: write, generate, review and publish its content. Admins only
 * (the api enforces it too); the Lingo menu shows them for the course in the URL (ADR 0048).
 */
export default async function TeachLayout({
  children,
  params,
}: LayoutProps<'/lingo/[exam]/teach'>) {
  const [user, { exam }, exams] = await Promise.all([
    currentUser(),
    params,
    apiFetch<ExamSummary[]>('/lingo/exams', { cache: 'no-store' }),
  ])
  const course = exams.find((e) => e.code === exam)
  if (user?.role !== 'ADMIN' || !course) notFound()
  return (
    <main
      className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-8 px-4 py-8"
    >
      {course.available ? (
        children
      ) : (
        // Its parts and question types live in the api's exam specs: nothing to write yet
        <p
          className="rounded-lg border border-dashed p-4 text-sm
            text-muted-foreground"
        >
          {course.name} chưa mở cho học viên và chưa có cấu trúc đề (phần thi,
          dạng câu) trong code api, nên chưa soạn được câu hỏi hay bài học cho
          khoá này.
        </p>
      )}
    </main>
  )
}
