'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'pulsoicon-react'

import { podcastSeriesHref, podcastsHref } from '@/lib/lingo'
import {
  podcastSeriesQueryOptions,
  podcastsQueryOptions,
} from '@/lib/queries/lingo'

import { PodcastSearch } from './podcast-search'

export const LEVEL_LABEL = { EASY: 'Dễ', MEDIUM: 'Vừa', HARD: 'Khó' } as const

const ROWS = 'flex flex-col divide-y rounded-xl border bg-card shadow-xs'
const ROW = `group flex items-center gap-4 px-5 py-4 transition-colors
  outline-none first:rounded-t-xl last:rounded-b-xl hover:bg-muted/50
  focus-visible:bg-muted/50`

function Intro() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-3xl font-medium tracking-tight">Podcast</h1>
      <p className="text-muted-foreground">
        Nghe bài thật, bật lời để đọc theo. Bấm vào một câu để nghe lại từ câu
        đó.
      </p>
    </div>
  )
}

/** The course's shows, each with its episode count and level. */
export function SeriesList({ exam }: { exam: string }) {
  const { data: series } = useQuery(podcastSeriesQueryOptions(exam))
  if (!series) return <p className="text-muted-foreground">Đang tải…</p>
  return (
    <>
      <Intro />
      <PodcastSearch exam={exam} />
      <ol className={ROWS}>
        {series.map((s) => (
          <li key={s.name}>
            <Link href={podcastSeriesHref(exam, s.name)} className={ROW}>
              <span className="min-w-0 flex-1 font-medium">
                {s.name || 'Khác'}
              </span>
              <span className="text-sm text-muted-foreground">
                {s.count} tập ·{' '}
                {s.difficulties.map((d) => LEVEL_LABEL[d]).join(', ')}
              </span>
              <ChevronRight
                aria-hidden
                className="size-4 text-muted-foreground"
              />
            </Link>
          </li>
        ))}
      </ol>
    </>
  )
}

/** Episodes of one series (all of the course when it has none) in the order they were imported. */
export function PodcastList({
  exam,
  series,
}: {
  exam: string
  series?: string
}) {
  const { data: podcasts } = useQuery(podcastsQueryOptions(exam, series))
  if (!podcasts) return <p className="text-muted-foreground">Đang tải…</p>

  return (
    <>
      {series ? (
        <div className="flex flex-col gap-2">
          <Link
            href={podcastsHref(exam)}
            className="flex w-fit items-center gap-1 text-sm
              text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft aria-hidden className="size-4" />
            Podcast
          </Link>
          <h1 className="text-3xl font-medium tracking-tight">{series}</h1>
        </div>
      ) : (
        <>
          <Intro />
          <PodcastSearch exam={exam} />
        </>
      )}
      {podcasts.length ? (
        <ol className={ROWS}>
          {podcasts.map((p) => (
            <li key={p.id}>
              <Link href={podcastsHref(exam, p.id)} className={ROW}>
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
