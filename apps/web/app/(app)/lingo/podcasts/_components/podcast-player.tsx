'use client'

import { useEffect, useRef, useState } from 'react'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { ChevronLeft } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import { podcastsHref } from '@/lib/lingo'
import { type PodcastLine, podcastQueryOptions } from '@/lib/queries/lingo'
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

/** An episode: the audio with its transcript, shown on demand and followed as it plays. */
export function PodcastPlayer({ exam, id }: { exam: string; id: string }) {
  const { data: podcast } = useQuery(podcastQueryOptions(exam, id))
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
      <Link
        href={podcastsHref(exam)}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground
          hover:text-foreground"
      >
        <ChevronLeft aria-hidden className="size-4" />
        Podcast
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">{podcast.title}</h1>
        <p className="text-sm text-muted-foreground">
          {LEVEL_LABEL[podcast.difficulty]}
          {podcast.summary && ` · ${podcast.summary}`}
        </p>
      </div>

      <div
        className="sticky top-0 z-10 flex flex-col gap-3 rounded-xl border
          bg-card p-3 shadow-xs"
      >
        <audio
          ref={audio}
          src={podcast.audioUrl}
          controls
          preload="metadata"
          className="w-full"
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

      {shown && (
        <ol id="podcast-lines" className="flex flex-col gap-1">
          {podcast.lines.map((line, i) => (
            <li key={i} id={`line-${i}`}>
              <button
                type="button"
                aria-current={i === active ? 'true' : undefined}
                onClick={() => seek(line.start)}
                className={cn(
                  `w-full rounded-lg px-3 py-2 text-left text-lg
                  transition-colors outline-none hover:bg-muted/50
                  focus-visible:bg-muted/50`,
                  i === active
                    ? 'font-medium text-foreground'
                    : 'text-muted-foreground',
                )}
              >
                {line.text}
              </button>
            </li>
          ))}
        </ol>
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
    </>
  )
}
