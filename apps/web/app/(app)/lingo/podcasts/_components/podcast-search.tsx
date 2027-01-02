'use client'

import { Fragment, useState } from 'react'

import Link from 'next/link'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Play, Search } from 'pulsoicon-react'

import { Input } from '@repo/ui/components/input'

import { podcastsHref } from '@/lib/lingo'
import { podcastSearchQueryOptions } from '@/lib/queries/lingo'
import { useDebounced } from '@/lib/use-debounced'

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** `text` with the searched words marked (word starts, any case: "run" marks "running"). */
export function marked(text: string, q: string) {
  const words = q
    .replace(/"/g, '')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return text
  const parts = text.split(new RegExp(`\\b(${words.join('|')}\\w*)`, 'gi'))
  return parts.map((part, i) =>
    i % 2 ? (
      <mark key={i} className="rounded-sm bg-primary/15 px-0.5 text-foreground">
        {part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

/** Finds episodes by what is said in them; a line opens the episode at that moment. */
export function PodcastSearch({ exam }: { exam: string }) {
  const [text, setText] = useState('')
  const q = useDebounced(text.trim())
  const { data, isFetching } = useQuery({
    ...podcastSearchQueryOptions(exam, q),
    placeholderData: keepPreviousData,
  })
  const episodes = q.length >= 2 ? (data ?? []) : []

  return (
    <section className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4
            -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label="Tìm trong lời podcast"
          placeholder='Tìm trong lời: climate, "make a decision"…'
          className="pl-9"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      {q.length >= 2 && !isFetching && episodes.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Không tập nào nói “{q}”.
        </p>
      )}
      {episodes.length > 0 && (
        <ol className="flex flex-col divide-y rounded-xl border bg-card">
          {episodes.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 px-5 py-4">
              <div className="flex flex-col">
                <span className="text-sm text-muted-foreground">
                  {e.series}
                </span>
                <Link
                  href={podcastsHref(exam, e.id)}
                  className="font-medium hover:underline"
                >
                  {e.title}
                </Link>
              </div>
              <ul className="flex flex-col gap-1">
                {e.matches.map((m) => (
                  <li key={m.line}>
                    <Link
                      href={podcastsHref(exam, e.id, m.start)}
                      className="flex items-baseline gap-2 rounded-md px-2 py-1
                        text-sm hover:bg-muted/50"
                    >
                      <Play
                        aria-hidden
                        className="size-3 shrink-0 self-center"
                      />
                      <span className="text-muted-foreground tabular-nums">
                        {clock(m.start)}
                      </span>
                      <span>{marked(m.text, q)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
