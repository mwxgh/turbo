'use client'

import { useQuery } from '@tanstack/react-query'
import { parseAsString, useQueryState } from 'nuqs'
import { Search } from 'pulsoicon-react'

import { Input } from '@repo/ui/components/input'
import { cn } from '@repo/ui/lib/utils'

import { type TrackSummary, tracksQueryOptions } from '@/lib/queries/studio'
import { CATEGORIES, categoryBySegment } from '@/lib/studio'

import { Empty, PageHeading, TrackGrid } from './learn-ui'

/** Lowercase without Vietnamese marks, so "co so du lieu" finds "Cơ sở dữ liệu". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()

const matches = (track: TrackSummary, query: string) =>
  fold(
    [track.title, track.summary, ...track.languages.map((l) => l.title)].join(
      ' ',
    ),
  ).includes(query)

/**
 * Every published track, by group: one tab per group (`?category=`), and a search over titles,
 * summaries and languages (`?q=`).
 */
export function LibraryView() {
  const { data: tracks } = useQuery(tracksQueryOptions())
  const [segment, setSegment] = useQueryState('category', parseAsString)
  const [q, setQ] = useQueryState('q', parseAsString.withDefault(''))
  const category = segment ? categoryBySegment(segment) : undefined
  const query = fold(q.trim())

  const present = CATEGORIES.filter((c) =>
    tracks?.some((t) => t.category === c.category),
  )
  const shown = (tracks ?? []).filter(
    (t) =>
      (!category || t.category === category.category) &&
      (!query || matches(t, query)),
  )

  return (
    <>
      <PageHeading title="Thư viện">
        <p>
          Mọi chủ đề của Studio: ngôn ngữ, framework, công cụ và kiến thức nền.
          Muốn học có thứ tự thì đi theo một lộ trình.
        </p>
      </PageHeading>

      <div className="flex flex-col gap-3">
        <div className="relative max-w-md">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4
              -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Tìm chủ đề"
            placeholder="Tìm chủ đề: react, docker, sql…"
            value={q}
            onChange={(e) => void setQ(e.target.value || null)}
            className="pl-9"
          />
        </div>
        <div
          role="group"
          aria-label="Nhóm chủ đề"
          className="flex flex-wrap gap-2"
        >
          {[{ segment: null, label: 'Tất cả' }, ...present].map((c) => {
            const active = (category?.segment ?? null) === c.segment
            return (
              <button
                key={c.segment ?? 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => void setSegment(c.segment)}
                className={cn(
                  `rounded-full border px-3 py-1 text-sm transition-colors
                  outline-none focus-visible:ring-3 focus-visible:ring-ring/50`,
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'hover:bg-muted/60',
                )}
              >
                {c.label}
              </button>
            )
          })}
        </div>
      </div>

      {!tracks ? (
        <p className="text-muted-foreground">Đang tải…</p>
      ) : !shown.length ? (
        <Empty>
          {query
            ? `Không có chủ đề nào khớp “${q.trim()}”.`
            : 'Nhóm này chưa có chủ đề.'}
        </Empty>
      ) : category || query ? (
        <TrackGrid tracks={shown} />
      ) : (
        present.map((c) => (
          <section
            key={c.segment}
            aria-labelledby={`group-${c.segment}`}
            className="flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1">
              <h2 id={`group-${c.segment}`} className="text-lg font-medium">
                {c.label}
              </h2>
              <p className="text-sm text-muted-foreground">{c.description}</p>
            </div>
            <TrackGrid
              tracks={shown.filter((t) => t.category === c.category)}
            />
          </section>
        ))
      )}
    </>
  )
}
