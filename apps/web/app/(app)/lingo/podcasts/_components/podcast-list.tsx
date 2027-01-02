'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'pulsoicon-react'

import { podcastsHref } from '@/lib/lingo'
import { podcastsQueryOptions } from '@/lib/queries/lingo'

export const LEVEL_LABEL = { EASY: 'Dễ', MEDIUM: 'Vừa', HARD: 'Khó' } as const

/** Episodes of the course in the order they were imported. */
export function PodcastList({ exam }: { exam: string }) {
  const { data: podcasts } = useQuery(podcastsQueryOptions(exam))
  if (!podcasts) return <p className="text-muted-foreground">Đang tải…</p>

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">Podcast</h1>
        <p className="text-muted-foreground">
          Nghe bài thật, bật lời để đọc theo. Bấm vào một câu để nghe lại từ câu
          đó.
        </p>
      </div>
      {podcasts.length ? (
        <ol
          className="flex flex-col divide-y rounded-xl border bg-card shadow-xs"
        >
          {podcasts.map((p) => (
            <li key={p.id}>
              <Link
                href={podcastsHref(exam, p.id)}
                className="group flex items-center gap-4 px-5 py-4
                  transition-colors outline-none first:rounded-t-xl
                  last:rounded-b-xl hover:bg-muted/50 focus-visible:bg-muted/50"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-medium">{p.title}</span>
                  {p.summary && (
                    <span className="line-clamp-2 text-sm text-muted-foreground">
                      {p.summary}
                    </span>
                  )}
                </div>
                <span className="text-sm text-muted-foreground">
                  {LEVEL_LABEL[p.difficulty]}
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">Chưa có tập nào.</p>
      )}
    </>
  )
}
