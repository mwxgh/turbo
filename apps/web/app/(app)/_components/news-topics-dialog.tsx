'use client'

import { useState } from 'react'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal, X } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@repo/ui/components/dialog'
import { MAX_NEWS_TAGS } from '@repo/utils'

import { withToast } from '@/lib/action-toast'
import { setNewsTopics } from '@/lib/news-actions'
import { newsKeys, popularTagsQueryOptions } from '@/lib/queries/news'

/**
 * Picks the user's tech-news topics among DEV.to's popular tags: picked ones sit as chips in
 * the search box (× removes one; `,` / Enter adds the typed tag, Backspace drops the last), in
 * pick order (the tab order). `onSaved` gets the new topics, so the card can leave a topic that is gone.
 */
export function NewsTopicsDialog({
  topics,
  onSaved,
}: {
  topics: string[]
  onSaved: (topics: string[]) => void
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(topics)
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const { data: popular, isError } = useQuery({
    ...popularTagsQueryOptions(),
    enabled: open,
  })

  const query = search.trim().toLowerCase()
  // Suggestions: popular tags not picked yet, matching what is typed
  const suggestions = (popular ?? []).filter(
    (tag) => !picked.includes(tag) && tag.includes(query),
  )
  const full = picked.length >= MAX_NEWS_TAGS

  const add = (tag: string) => {
    if (full || picked.includes(tag)) return
    setPicked([...picked, tag])
    setSearch('')
  }
  const remove = (tag: string) => setPicked(picked.filter((t) => t !== tag))

  async function save(tags: string[]) {
    setSaving(true)
    const res = await withToast(setNewsTopics(tags), {
      success: 'Topics saved',
      error: 'Could not save the topics',
    })
    setSaving(false)
    if (res.errors) return
    await queryClient.invalidateQueries({ queryKey: newsKeys.topics() })
    onSaved(tags)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Start from the saved topics each time
        if (next) {
          setPicked(topics)
          setSearch('')
        }
        setOpen(next)
      }}
    >
      <DialogTrigger
        render={
          <Button size="icon-sm" variant="ghost" aria-label="Choose topics" />
        }
      >
        <SlidersHorizontal aria-hidden="true" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Choose topics</DialogTitle>
          <DialogDescription>
            Up to {MAX_NEWS_TAGS} DEV.to tags, shown as tabs in the order you
            pick them.
          </DialogDescription>
        </DialogHeader>
        <div
          className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg
            border border-input px-2 py-1.5 focus-within:border-ring
            focus-within:ring-3 focus-within:ring-ring/50"
        >
          {picked.map((tag, index) => (
            <span
              key={tag}
              className="flex items-center gap-0.5 rounded-md bg-secondary
                py-0.5 pr-0.5 pl-2 text-sm text-secondary-foreground"
            >
              #{tag}
              {index < picked.length - 1 && ','}
              <button
                type="button"
                aria-label={`Remove #${tag}`}
                className="rounded-sm p-0.5 text-muted-foreground
                  hover:bg-background hover:text-foreground"
                onClick={() => remove(tag)}
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            aria-label="Search tags"
            placeholder={full ? '' : 'Search tags'}
            disabled={full}
            className="min-w-24 flex-1 bg-transparent text-sm outline-none
              placeholder:text-muted-foreground"
            value={search}
            onChange={(event) => setSearch(event.target.value.replace(',', ''))}
            onKeyDown={(event) => {
              // The box's own value: a key can come before React re-renders
              const typed = event.currentTarget.value.trim().toLowerCase()
              // `,` or Enter picks the tag typed (or the first match)
              if (event.key === ',' || event.key === 'Enter') {
                event.preventDefault()
                const matches = (popular ?? []).filter(
                  (t) => !picked.includes(t) && t.includes(typed),
                )
                const tag = matches.find((t) => t === typed) ?? matches[0]
                if (typed && tag) add(tag)
              } else if (event.key === 'Backspace' && !typed && picked.length)
                remove(picked.at(-1)!)
            }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {picked.length}/{MAX_NEWS_TAGS} picked
        </p>
        <div
          role="group"
          aria-label="Tags"
          className="flex max-h-60 flex-wrap content-start gap-1.5
            overflow-y-auto"
        >
          {isError && (
            <p className="text-sm text-muted-foreground">
              DEV.to tags could not be loaded right now.
            </p>
          )}
          {!popular && !isError && (
            <p className="text-sm text-muted-foreground">Loading tags…</p>
          )}
          {suggestions.map((tag) => (
            <Button
              key={tag}
              size="sm"
              variant="outline"
              disabled={full}
              onClick={() => add(tag)}
            >
              #{tag}
            </Button>
          ))}
        </div>
        <DialogFooter className="sm:justify-between">
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => void save([])}
          >
            Reset to defaults
          </Button>
          <Button
            disabled={saving || picked.length === 0}
            onClick={() => void save(picked)}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
