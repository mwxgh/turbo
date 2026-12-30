'use client'

import { useState } from 'react'

import Link from 'next/link'

import { Loader2 } from 'pulsoicon-react'

import { Button, buttonVariants } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'
import { cn } from '@repo/ui/lib/utils'

import {
  ListeningPlayer,
  Passage,
  Transcript,
} from '@/app/(app)/lingo/_components/question-media'
import { LETTERS, type lessonsHref } from '@/lib/lingo'
import {
  saveAnswer,
  startDailyPractice,
  submitAttempt,
} from '@/lib/lingo-actions'
import type { Attempt } from '@/lib/queries/lingo'

/** A few questions answered on the page: an ordinary attempt, so it counts in history and stats. */
export function QuizStep({
  exam,
  step,
  title,
  description,
  href,
  saving,
  onDone,
}: {
  exam: string
  step: 'INPUT' | 'FIX'
  title: string
  description: string
  /** The lesson these questions belong to */
  href?: ReturnType<typeof lessonsHref>
  saving: boolean
  onDone: () => void
}) {
  const [attempt, setAttempt] = useState<Attempt>()
  const [choices, setChoices] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState(false)

  async function act(
    call: () => Promise<{ data?: Attempt; errors?: string[] }>,
  ) {
    setBusy(true)
    try {
      const res = await call()
      if (res.data) setAttempt(res.data)
      else
        toast.error('Không thực hiện được', {
          description: res.errors?.join(' · '),
        })
    } catch {
      toast.error('Không kết nối được máy chủ')
    } finally {
      setBusy(false)
    }
  }

  async function submit(id: string) {
    const saved = await Promise.all(
      Object.entries(choices).map(([question, choice]) =>
        saveAnswer(id, question, { choice }),
      ),
    )
    // Not graded with an answer missing: it would count as wrong
    const errors = saved.flatMap((res) => res.errors ?? [])
    return errors.length ? { errors } : submitAttempt(id)
  }

  const submitted = Boolean(attempt?.submittedAt)
  return (
    <section
      aria-labelledby={`${step}-heading`}
      className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-xs"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${step}-heading`} className="text-xl font-medium">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {!attempt ? (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy}
            onClick={() => void act(() => startDailyPractice(exam, step))}
          >
            {busy && (
              <Loader2
                aria-hidden
                className="animate-spin motion-reduce:animate-none"
              />
            )}
            Bắt đầu
          </Button>
          {href && (
            <Link href={href} className={buttonVariants({ variant: 'ghost' })}>
              Đọc bài học trước
            </Link>
          )}
        </div>
      ) : (
        <>
          {attempt.questions.map((q, i) => {
            // Questions of one text follow each other: its media shows once
            const first = attempt.questions[i - 1]?.itemId !== q.itemId
            return (
              <div key={q.id} className="flex flex-col gap-3">
                {first && (q.transcript || q.audioUrl) && (
                  <ListeningPlayer
                    lines={q.transcript ?? []}
                    audioUrl={q.audioUrl}
                  />
                )}
                {first && submitted && q.transcript && (
                  <Transcript lines={q.transcript} />
                )}
                {first && q.passage && <Passage text={q.passage} />}
                <fieldset
                  disabled={submitted || busy}
                  className="flex flex-col gap-2"
                >
                  <legend className="mb-2 font-medium" lang="en">
                    {i + 1}. {q.text}
                  </legend>
                  {q.options.map((option, choice) => (
                    <label
                      key={choice}
                      className={cn(
                        `flex cursor-pointer items-center gap-3 rounded-lg
                          border px-4 py-2.5 has-checked:border-primary
                          has-focus-visible:ring-3
                          has-focus-visible:ring-ring/50`,
                        submitted && 'cursor-default',
                        submitted &&
                          choice === q.answer &&
                          `border-emerald-600 bg-emerald-500/10
                            has-checked:border-emerald-600`,
                        submitted &&
                          choice !== q.answer &&
                          choice === choices[q.id] &&
                          `border-destructive bg-destructive/10
                            has-checked:border-destructive`,
                      )}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={choices[q.id] === choice}
                        onChange={() =>
                          setChoices((c) => ({ ...c, [q.id]: choice }))
                        }
                        className="accent-primary"
                      />
                      <span lang="en">{option}</span>
                    </label>
                  ))}
                </fieldset>
                {submitted && (
                  <p className="text-sm leading-relaxed">
                    <span
                      className={cn(
                        'font-medium',
                        q.correct
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-destructive',
                      )}
                    >
                      {q.correct ? 'Đúng.' : `Đáp án ${LETTERS[q.answer!]}.`}
                    </span>{' '}
                    {q.explanationVi}
                  </p>
                )}
              </div>
            )
          })}
          {submitted ? (
            <div className="flex flex-wrap items-center gap-4">
              <Button disabled={saving} onClick={onDone}>
                Sang phần tiếp theo
              </Button>
              <p role="status" className="text-sm tabular-nums">
                Đúng {attempt.correct}/{attempt.total} câu
              </p>
            </div>
          ) : (
            <Button
              className="self-start"
              disabled={busy || Object.keys(choices).length < attempt.total}
              onClick={() => void act(() => submit(attempt.id))}
            >
              Kiểm tra
            </Button>
          )}
        </>
      )}
    </section>
  )
}
