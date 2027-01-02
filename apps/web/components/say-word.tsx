'use client'

import type { ReactNode } from 'react'

import { Volume2 } from 'pulsoicon-react'

import { speak } from '@/lib/speech'

/** A word (or phrase) in running text that is read aloud, in a US voice, when clicked. */
export function SayWord({
  text,
  children,
}: {
  text: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={`Nghe “${text}”`}
      onClick={() => speak([{ speaker: 'W', accent: 'US', text }], () => {})}
      className="inline-flex items-baseline gap-1 rounded-md font-medium
        text-primary underline decoration-dotted underline-offset-4 outline-none
        hover:decoration-solid focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {children}
      <Volume2 aria-hidden className="size-3.5 self-center" />
    </button>
  )
}
