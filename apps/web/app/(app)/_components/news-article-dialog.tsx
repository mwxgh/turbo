'use client'

import { useQuery } from '@tanstack/react-query'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'

import { Markdown } from '@/components/markdown'
import { newsArticleQueryOptions } from '@/lib/queries/news'

/** A DEV.to article read in a wide modal over the home page; × (or Back) closes it. */
export function NewsArticleDialog({
  id,
  onClose,
}: {
  id: number | null
  onClose: () => void
}) {
  const { data: article, isError } = useQuery({
    ...newsArticleQueryOptions(id ?? 0),
    enabled: id !== null,
  })

  return (
    <Dialog open={id !== null} onOpenChange={(open) => !open && onClose()}>
      {/* The body scrolls, not the popup: × stays in its corner */}
      <DialogContent className="p-0 sm:max-w-3xl">
        <div
          className="flex max-h-[90vh] flex-col gap-6 overflow-y-auto px-6 pt-12
            pb-6"
        >
          {article ? (
            <>
              <DialogHeader className="gap-3">
                {article.coverImage && (
                  // eslint-disable-next-line @next/next/no-img-element -- remote DEV.to image, no next/image domain config
                  <img
                    src={article.coverImage}
                    alt=""
                    className="aspect-[2/1] w-full rounded-xl object-cover"
                  />
                )}
                <DialogTitle
                  className="pr-8 text-2xl font-medium tracking-tight
                    text-balance"
                >
                  {article.title}
                </DialogTitle>
                <DialogDescription>
                  {article.author.name} ·{' '}
                  {new Date(article.publishedAt).toLocaleDateString('en', {
                    dateStyle: 'medium',
                  })}{' '}
                  · {article.readingMinutes} min read
                  {article.tags.length > 0 &&
                    ` · ${article.tags.map((tag) => `#${tag}`).join(' ')}`}
                </DialogDescription>
              </DialogHeader>
              <Markdown>{article.bodyMarkdown}</Markdown>
              <footer className="border-t pt-4 text-sm text-muted-foreground">
                Originally published by {article.author.name} on{' '}
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium underline underline-offset-4
                    hover:text-primary"
                >
                  DEV.to
                </a>
                .
              </footer>
            </>
          ) : (
            <DialogHeader>
              <DialogTitle>
                {isError ? 'This article could not be loaded' : 'Loading…'}
              </DialogTitle>
              <DialogDescription>
                {isError
                  ? 'Try again later, or read it on DEV.to.'
                  : 'From DEV.to'}
              </DialogDescription>
            </DialogHeader>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
