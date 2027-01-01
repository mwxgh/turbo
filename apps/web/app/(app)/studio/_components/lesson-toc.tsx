'use client'

import { useEffect } from 'react'

import { cn } from '@repo/ui/lib/utils'

/**
 * Headings of a lesson's Markdown (`#` to `###`, outside code fences), in order; `#` renders as
 * h2 like `##` (components/markdown.tsx).
 */
export function lessonHeadings(markdown: string) {
  let fence: string | null = null
  return markdown.split('\n').flatMap((line) => {
    const open = /^\s*(```|~~~)/.exec(line)?.[1]
    if (open) {
      fence = fence === null ? open : fence === open ? null : fence
      return []
    }
    const m = fence === null && /^(#{1,3})\s+(.+?)\s*#*\s*$/.exec(line)
    if (!m) return []
    return [
      {
        level: m[1]!.length === 3 ? 3 : 2,
        text: m[2]!.replace(/[`*_]/g, ''),
      },
    ]
  })
}

/**
 * "Trong bài này": the lesson's h2 / h3 as links. The rendered headings get the ids `muc-<n>` in
 * the same order. Hidden when the lesson has fewer than two.
 */
export function LessonToc({
  article,
  content,
}: {
  article: React.RefObject<HTMLElement | null>
  /** The lesson's Markdown */
  content: string
}) {
  const headings = lessonHeadings(content)

  useEffect(() => {
    article.current
      ?.querySelectorAll<HTMLHeadingElement>('h2, h3')
      .forEach((el, i) => {
        el.id = `muc-${i + 1}`
        el.classList.add('scroll-mt-20')
      })
  }, [article, content])

  if (headings.length < 2) return null
  return (
    <nav aria-label="Trong bài này" className="flex flex-col gap-2 text-sm">
      <p className="font-medium">Trong bài này</p>
      <ol className="flex flex-col gap-1.5 border-l">
        {headings.map((h, i) => (
          <li key={i}>
            <a
              href={`#muc-${i + 1}`}
              className={cn(
                `-ml-px block border-l border-transparent py-0.5 pr-2
                text-muted-foreground outline-none hover:border-foreground
                hover:text-foreground focus-visible:ring-3
                focus-visible:ring-ring/50`,
                h.level === 3 ? 'pl-6' : 'pl-3',
              )}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
