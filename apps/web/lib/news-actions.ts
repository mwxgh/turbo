'use server'

import { run } from '@/lib/action-result'
import { apiFetch } from '@/lib/api'

/** Saves the tech-news topics (tab order); `[]` goes back to the defaults. */
export async function setNewsTopics(tags: string[]) {
  return run(() =>
    apiFetch<string[]>('/news/topics', {
      method: 'PUT',
      body: JSON.stringify({ tags }),
    }),
  )
}
