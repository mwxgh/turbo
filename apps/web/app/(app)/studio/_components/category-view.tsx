'use client'

import Link from 'next/link'

import { useQuery } from '@tanstack/react-query'
import { parseAsString, useQueryState } from 'nuqs'
import { ArrowRight } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'

import { type TrackSummary, tracksQueryOptions } from '@/lib/queries/studio'
import { categoryBySegment, trackHref } from '@/lib/studio'

import { Empty, PageHeading, TrackGrid } from './learn-ui'

export function CategoryView({ segment }: { segment: string }) {
  const category = categoryBySegment(segment)
  const { data: tracks } = useQuery(tracksQueryOptions())
  if (!category) return null
  const inGroup = tracks?.filter((t) => t.category === category.category)

  return (
    <>
      <PageHeading title={category.label}>
        <p>{category.description}</p>
      </PageHeading>
      {!tracks || !inGroup ? (
        <p className="text-muted-foreground">Đang tải…</p>
      ) : !inGroup.length ? (
        <Empty>Chưa có chủ đề nào trong nhóm này.</Empty>
      ) : category.category === 'FRAMEWORK' ? (
        <Frameworks frameworks={inGroup} tracks={tracks} />
      ) : (
        <TrackGrid tracks={inGroup} />
      )}
    </>
  )
}

/** Frameworks, filtered by one of their languages (`?language=<slug>`). */
function Frameworks({
  frameworks,
  tracks,
}: {
  frameworks: TrackSummary[]
  tracks: TrackSummary[]
}) {
  const [slug, setSlug] = useQueryState('language', parseAsString)
  const usesLanguage = (framework: TrackSummary, language: string) =>
    framework.languages.some((l) => l.slug === language)
  // Language tracks with at least one framework, in the order of the Ngôn ngữ page
  const languages = tracks.filter(
    (t) =>
      t.category === 'LANGUAGE' &&
      frameworks.some((framework) => usesLanguage(framework, t.slug)),
  )
  const selected = languages.find((l) => l.slug === slug)
  const shown = selected
    ? frameworks.filter((framework) => usesLanguage(framework, selected.slug))
    : frameworks

  return (
    <div className="flex flex-col gap-4">
      {languages.length > 0 && (
        <div
          role="group"
          aria-label="Lọc theo ngôn ngữ"
          className="flex flex-wrap gap-2"
        >
          <Button
            size="sm"
            variant={selected ? 'outline' : 'default'}
            aria-pressed={!selected}
            onClick={() => void setSlug(null)}
          >
            Tất cả
          </Button>
          {languages.map((language) => (
            <Button
              key={language.slug}
              size="sm"
              variant={selected === language ? 'default' : 'outline'}
              aria-pressed={selected === language}
              onClick={() => void setSlug(language.slug)}
            >
              {language.title}
            </Button>
          ))}
        </div>
      )}
      {selected && (
        <Link
          href={trackHref(selected.slug)}
          className="flex w-fit items-center gap-1.5 rounded-sm text-sm
            font-medium text-emerald-700 underline-offset-4 outline-none
            hover:underline focus-visible:ring-3 focus-visible:ring-ring/50
            dark:text-emerald-300"
        >
          Học {selected.title} ({selected.done}/{selected.lessons} bài)
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      )}
      <TrackGrid tracks={shown} />
    </div>
  )
}
