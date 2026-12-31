'use client'

import { type FormEvent, useState } from 'react'

import { Check, Loader2, RotateCcw, X } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import { InlineCode } from '@/components/inline-code'
import type { QuizResult } from '@/lib/queries/studio'

export type GradedQuiz = Pick<
  QuizResult,
  'score' | 'total' | 'passed' | 'results'
>

/**
 * Multiple-choice questions: one choice each, submit, then the right answer and why for every
 * question. Shared by the end-of-lesson quiz and the review round.
 */
export function QuizForm({
  id,
  title,
  hint,
  questions,
  submit,
  result: renderResult,
  retry = true,
}: {
  id: string
  title: string
  /** Shown next to the title before grading */
  hint: string
  questions: { id: string; prompt: string; choices: string[] }[]
  /** Grades the answers; null when it failed (the caller tells why) */
  submit: (answers: number[]) => Promise<GradedQuiz | null>
  /** Below the questions once graded */
  result: (result: GradedQuiz) => React.ReactNode
  /** Offer "Làm lại" once graded */
  retry?: boolean
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    questions.map(() => null),
  )
  const [result, setResult] = useState<GradedQuiz | null>(null)
  const [pending, setPending] = useState(false)
  const complete = answers.every((a) => a !== null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!complete) return
    setPending(true)
    try {
      setResult(await submit(answers.map((a) => a ?? 0)))
    } finally {
      setPending(false)
    }
  }

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-lg font-medium">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {result ? `Đúng ${result.score}/${result.total}` : hint}
        </p>
      </div>

      <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-6">
        {questions.map((question, qi) => {
          const graded = result?.results[qi]
          return (
            <fieldset key={question.id} className="flex flex-col gap-2">
              <legend className="mb-2 font-medium text-pretty">
                <span className="mr-2 text-muted-foreground tabular-nums">
                  {qi + 1}.
                </span>
                <InlineCode text={question.prompt} />
              </legend>
              {question.choices.map((choice, ci) => {
                const chosen = answers[qi] === ci
                const right = graded && graded.answer === ci
                const wrong = graded && chosen && !graded.correct
                return (
                  <label
                    key={ci}
                    className={cn(
                      `flex cursor-pointer items-center gap-3 rounded-lg border
                      px-3 py-2 text-sm transition-colors
                      has-focus-visible:ring-3 has-focus-visible:ring-ring/50`,
                      !graded &&
                        (chosen
                          ? 'border-primary bg-primary/5'
                          : 'hover:bg-muted/50'),
                      right &&
                        `border-emerald-600 bg-emerald-500/10
                        dark:border-emerald-400`,
                      wrong && 'border-destructive bg-destructive/10',
                      graded && 'cursor-default',
                    )}
                  >
                    <input
                      type="radio"
                      name={`${id}-${question.id}`}
                      checked={chosen}
                      disabled={!!graded}
                      onChange={() =>
                        setAnswers((prev) =>
                          prev.map((a, i) => (i === qi ? ci : a)),
                        )
                      }
                      className="accent-primary"
                    />
                    <InlineCode text={choice} className="flex-1" />
                    {right && (
                      <Check
                        aria-label="Đáp án đúng"
                        className="size-4 text-emerald-600
                          dark:text-emerald-400"
                      />
                    )}
                    {wrong && (
                      <X
                        aria-label="Bạn chọn sai"
                        className="size-4 text-destructive"
                      />
                    )}
                  </label>
                )
              })}
              {graded?.explanation && (
                <p className="text-sm text-pretty text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Giải thích:{' '}
                  </span>
                  <InlineCode text={graded.explanation} />
                </p>
              )}
            </fieldset>
          )
        })}

        <div className="flex flex-wrap items-center gap-3">
          {result ? (
            <>
              {renderResult(result)}
              {retry && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setResult(null)
                    setAnswers(questions.map(() => null))
                  }}
                >
                  <RotateCcw aria-hidden />
                  Làm lại
                </Button>
              )}
            </>
          ) : (
            <Button type="submit" disabled={!complete || pending}>
              {pending && (
                <Loader2
                  aria-hidden
                  className="animate-spin motion-reduce:animate-none"
                />
              )}
              Nộp bài
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
