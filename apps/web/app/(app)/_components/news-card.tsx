'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useQueryStates } from 'nuqs'

import { Button } from '@repo/ui/components/button'

import {
  newsParsers,
  newsQueryOptions,
  newsTopicsQueryOptions,
} from '@/lib/queries/news'

import { NewsArticleDialog } from './news-article-dialog'
import { NewsTopicsDialog } from './news-topics-dialog'

/** The home page's tech news: DEV.to's top articles of the week, by the user's topics, read inside the app. */
export function NewsCard() {
  const [{ tag, article: openId }, setState] = useQueryStates(newsParsers)
  const { data: topics } = useQuery(newsTopicsQueryOptions())
  // The last topic's articles stay while the next one loads: no jump to empty
  const { data: articles, isError } = useQuery({
    ...newsQueryOptions(tag),
    placeholderData: keepPreviousData,
  })
  if (!articles && !isError) return null

  return (
    <section
      aria-labelledby="news-heading"
      className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="news-heading" className="font-medium">
          Tech news
        </h2>
        <a
          href="https://dev.to/top/week"
          target="_blank"
          rel="noreferrer"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          From DEV.to
        </a>
      </div>
      <div className="flex items-start gap-2">
        <div
          role="group"
          aria-label="Topics"
          className="flex flex-1 flex-wrap gap-1.5"
        >
          {[null, ...(topics ?? [])].map((topic) => (
            <Button
              key={topic ?? 'all'}
              size="sm"
              variant={topic === tag ? 'secondary' : 'ghost'}
              aria-pressed={topic === tag}
              onClick={() => void setState({ tag: topic })}
            >
              {topic ? `#${topic}` : 'All'}
            </Button>
          ))}
        </div>
        {topics && (
          <NewsTopicsDialog
            topics={topics}
            onSaved={(next) => {
              // The open topic was removed (or reset away): back to all
              if (tag && !next.includes(tag)) void setState({ tag: null })
            }}
          />
        )}
      </div>
      {articles?.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.id}>
              <button
                type="button"
                onClick={() => void setState({ article: article.id })}
                className="group flex h-full w-full flex-col gap-2 rounded-lg
                  border p-3 text-left outline-none hover:bg-muted/50
                  focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {article.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element -- remote DEV.to image, no next/image domain config
                  <img
                    src={article.coverImage}
                    alt=""
                    loading="lazy"
                    className="aspect-[2/1] w-full rounded-md object-cover"
                  />
                )}
                <span className="font-medium text-pretty group-hover:underline">
                  {article.title}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">
                  {article.description}
                </span>
                <span className="mt-auto text-xs text-muted-foreground">
                  {article.author.name} · {article.readingMinutes} min read
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {isError ? 'News could not be loaded right now.' : 'No news today.'}
        </p>
      )}
      <NewsArticleDialog
        id={openId}
        onClose={() => void setState({ article: null })}
      />
    </section>
  )
}
