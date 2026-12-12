'use client'

import { useState } from 'react'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ExternalLink } from 'pulsoicon-react'

import { Button, buttonVariants } from '@repo/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'
import {
  DEFAULT_VNEXPRESS_CATEGORY,
  VNEXPRESS_CATEGORIES,
  type VnExpressCategory,
} from '@repo/utils'

import {
  type VnExpressArticle,
  vnexpressQueryOptions,
} from '@/lib/queries/news'

const CATEGORIES = Object.entries(VNEXPRESS_CATEGORIES) as [
  VnExpressCategory,
  string,
][]

const published = (iso: string) =>
  iso &&
  new Date(iso).toLocaleString('vi', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  })

/**
 * VnExpress news by feed (Vietnamese). The RSS gives only a summary, so the modal shows it with
 * a link to the full story on vnexpress.net: their pages refuse iframes (`frame-ancestors`), and
 * their RSS terms ask to name the source.
 */
export function VnExpressCard() {
  const [category, setCategory] = useState(DEFAULT_VNEXPRESS_CATEGORY)
  // The last feed's stories stay while the next one loads: no jump to empty
  const { data: articles, isError } = useQuery({
    ...vnexpressQueryOptions(category),
    placeholderData: keepPreviousData,
  })
  const [open, setOpen] = useState<VnExpressArticle | null>(null)
  if (!articles && !isError) return null

  return (
    <section
      aria-labelledby="vnexpress-heading"
      className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="vnexpress-heading" className="font-medium">
          Tin tức
        </h2>
        <a
          href="https://vnexpress.net"
          target="_blank"
          rel="noreferrer"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Từ VnExpress
        </a>
      </div>
      <div
        role="group"
        aria-label="Chuyên mục"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {CATEGORIES.map(([slug, label]) => (
          <Button
            key={slug}
            size="sm"
            variant={slug === category ? 'secondary' : 'ghost'}
            aria-pressed={slug === category}
            className="shrink-0"
            onClick={() => setCategory(slug)}
          >
            {label}
          </Button>
        ))}
      </div>
      {articles?.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.id}>
              <button
                type="button"
                onClick={() => setOpen(article)}
                className="group flex h-full w-full flex-col gap-2 rounded-lg
                  border p-3 text-left outline-none hover:bg-muted/50
                  focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {article.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element -- remote VnExpress photo, no next/image domain config
                  <img
                    src={article.imageUrl}
                    alt=""
                    loading="lazy"
                    className="aspect-[2/1] w-full rounded-md object-cover"
                  />
                )}
                <span className="font-medium text-pretty group-hover:underline">
                  {article.title}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">
                  {article.summary}
                </span>
                <span className="mt-auto text-xs text-muted-foreground">
                  {published(article.publishedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {isError
            ? 'Chưa tải được tin từ VnExpress, thử lại sau.'
            : 'Chưa có tin mới.'}
        </p>
      )}

      <Dialog
        open={open !== null}
        onOpenChange={(next) => !next && setOpen(null)}
      >
        <DialogContent className="p-0 sm:max-w-2xl">
          {open && (
            <div
              className="flex max-h-[90vh] flex-col gap-4 overflow-y-auto px-6
                pt-12 pb-6"
            >
              {open.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- remote VnExpress photo, no next/image domain config
                <img
                  src={open.imageUrl}
                  alt=""
                  className="aspect-[2/1] w-full rounded-xl object-cover"
                />
              )}
              <DialogHeader className="gap-2">
                <DialogTitle
                  className="text-2xl font-medium tracking-tight text-balance"
                >
                  {open.title}
                </DialogTitle>
                <DialogDescription>
                  VnExpress · {published(open.publishedAt)}
                </DialogDescription>
              </DialogHeader>
              <p className="leading-relaxed text-pretty">{open.summary}</p>
              <a
                href={open.url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ className: 'self-start' })}
              >
                Đọc tiếp trên VnExpress
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
