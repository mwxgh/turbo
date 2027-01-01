'use client'

import { useState } from 'react'

import { useRouter } from 'next/navigation'

import { toast } from '@repo/ui/components/sonner'

import { takeHref } from '@/lib/lingo'
import { startAttempt } from '@/lib/lingo-actions'

/**
 * Starts an attempt and opens the exam room. `pending` names what is starting and stays set
 * while the room loads, so a second click cannot open a second attempt.
 */
export function useStartAttempt<K extends string = 'start'>() {
  const router = useRouter()
  const [pending, setPending] = useState<K>()
  async function start(
    input: Parameters<typeof startAttempt>[0],
    key = 'start' as K,
  ) {
    setPending(key)
    try {
      const res = await startAttempt(input)
      if (res.data) return router.push(takeHref(res.data.id))
      toast.error('Không bắt đầu được bài', {
        description: res.errors?.join(' · '),
      })
    } catch {
      toast.error('Không kết nối được máy chủ')
    }
    setPending(undefined)
  }
  return { pending, start }
}
