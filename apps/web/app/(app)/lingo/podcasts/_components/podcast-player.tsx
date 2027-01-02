'use client'

import { Fragment, useEffect, useRef, useState } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'pulsoicon-react'

import { Button, buttonVariants } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import { podcastSeriesHref, podcastsHref } from '@/lib/lingo'
import {
  type Podcast,
  type PodcastLine,
  podcastQueryOptions,
} from '@/lib/queries/lingo'
import { SPEEDS } from '@/lib/speech'

import { LEVEL_LABEL } from './podcast-list'

/** Index of the line being heard at `time`: the last one started (gaps keep it), -1 before the first. */
export function activeLine(lines: PodcastLine[], time: number) {
  let found = -1
  for (const [i, line] of lines.entries()) {
    if (line.start > time) break
    found = i
  }
  return found
}

/** The words of `line` as rendered: each lit once heard (all of them when the line has no word times). */
export function lineWords(line: PodcastLine, time: number) {
  return line.text
    .split(/\s+/)
    .map((text, i) => ({ text, lit: (line.words?.[i] ?? line.start) <= time }))
}

/** An episode: the transcript, karaoke-style, over the audio controls; ←/→ move between episodes. */
export function PodcastPlayer({
  exam,
  id,
  startAt,
}: {
  exam: string
  id: string
  /** Second to start at (a search hit) */
  startAt?: number
}) {
  const { data: podcast } = useQuery(podcastQueryOptions(exam, id))
  const router = useRouter()
  const audio = useRef<HTMLAudioElement>(null)
  const [time, setTime] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [shown, setShown] = useState(true)
  const active = podcast ? activeLine(podcast.lines, time) : -1

  useEffect(() => {
    if (!shown || active < 0) return
    document
      .getElementById(`line-${active}`)
      ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [active, shown])

  const prev = podcast?.prev
  const next = podcast?.next
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, textarea, audio')
      )
        return
      const to =
        e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : null
      if (to) router.push(podcastsHref(exam, to.id))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [exam, prev, next, router])

  if (!podcast) return <p className="text-muted-foreground">Đang tải…</p>

  function seek(start: number) {
    const el = audio.current
    if (!el) return
    el.currentTime = start
    setTime(start)
    void el.play().catch(() => undefined)
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 text-sm">
        <Link
          href={
            podcast.series
              ? podcastSeriesHref(exam, podcast.series)
              : podcastsHref(exam)
          }
          className="flex items-center gap-1 text-muted-foreground
            hover:text-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" />
          {podcast.series || 'Podcast'}
        </Link>
        <nav aria-label="Chuyển tập" className="flex gap-1">
          <EpisodeLink exam={exam} to={podcast.prev} dir="prev" />
          <EpisodeLink exam={exam} to={podcast.next} dir="next" />
        </nav>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">{podcast.title}</h1>
        <p className="text-sm text-muted-foreground">
          {LEVEL_LABEL[podcast.difficulty]}
          {podcast.summary && ` · ${podcast.summary}`}
        </p>
      </div>

      {shown ? (
        <ol id="podcast-lines" className="flex flex-col gap-2 pb-[40vh]">
          {podcast.lines.map((line, i) => (
            <li key={i} id={`line-${i}`} className="scroll-mt-24">
              <button
                type="button"
                aria-current={i === active ? 'true' : undefined}
                onClick={() => seek(line.start)}
                className={cn(
                  `w-full rounded-lg px-3 py-2 text-left text-2xl font-semibold
                    tracking-tight text-pretty transition-colors outline-none
                    hover:bg-muted/50 focus-visible:bg-muted/50 sm:text-3xl`,
                  i === active ? 'text-foreground' : 'text-muted-foreground/60',
                )}
              >
                {i === active
                  ? lineWords(line, time).map((w, j) => (
                      <Fragment key={j}>
                        {j > 0 && ' '}
                        <span
                          className={cn(
                            'transition-colors duration-200',
                            !w.lit && 'text-muted-foreground/60',
                          )}
                        >
                          {w.text}
                        </span>
                      </Fragment>
                    ))
                  : line.text}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-16 text-center text-muted-foreground">
          Lời đang ẩn. Nghe trước, rồi bấm “Hiện lời” để đối chiếu.
        </p>
      )}

      {podcast.sourceUrl && (
        <p className="text-sm text-muted-foreground">
          Nguồn:{' '}
          <a
            href={podcast.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4"
          >
            {new URL(podcast.sourceUrl).hostname}
          </a>
        </p>
      )}

      <div
        className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border
          bg-card/95 p-3 shadow-md backdrop-blur"
      >
        <audio
          ref={audio}
          src={podcast.audioUrl}
          controls
          preload="metadata"
          className="w-full"
          onLoadedMetadata={(e) => {
            if (!startAt) return
            e.currentTarget.currentTime = startAt
            setTime(startAt)
          }}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onSeeked={(e) => setTime(e.currentTarget.currentTime)}
        />
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Tốc độ" className="flex gap-1">
            {SPEEDS.map((s) => (
              <Button
                key={s}
                type="button"
                size="sm"
                variant={s === speed ? 'secondary' : 'ghost'}
                aria-pressed={s === speed}
                onClick={() => {
                  setSpeed(s)
                  if (audio.current) audio.current.playbackRate = s
                }}
              >
                {s}×
              </Button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="ml-auto"
            aria-expanded={shown}
            aria-controls="podcast-lines"
            onClick={() => setShown((s) => !s)}
          >
            {shown ? 'Ẩn lời' : 'Hiện lời'}
          </Button>
        </div>
      </div>
    </>
  )
}

function EpisodeLink({
  exam,
  to,
  dir,
}: {
  exam: string
  to: Podcast['prev']
  dir: 'prev' | 'next'
}) {
  const label = dir === 'prev' ? 'Tập trước' : 'Tập sau'
  const content =
    dir === 'prev' ? (
      <>
        <ChevronLeft aria-hidden className="size-4" />
        {label}
      </>
    ) : (
      <>
        {label}
        <ChevronRight aria-hidden className="size-4" />
      </>
    )
  const className = buttonVariants({ variant: 'ghost', size: 'sm' })
  if (!to)
    return (
      <span aria-disabled className={cn(className, 'opacity-50')}>
        {content}
      </span>
    )
  return (
    <Link
      href={podcastsHref(exam, to.id)}
      title={to.title}
      className={className}
    >
      {content}
    </Link>
  )
}
