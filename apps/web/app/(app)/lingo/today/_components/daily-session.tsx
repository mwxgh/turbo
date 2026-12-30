'use client'

import { useState } from 'react'

import Link from 'next/link'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck } from 'pulsoicon-react'

import { buttonVariants } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'
import { cn } from '@repo/ui/lib/utils'

import { lessonsHref, partLabel } from '@/lib/lingo'
import { finishDailyStep } from '@/lib/lingo-actions'
import {
  type DailyStepId,
  dailyQueryOptions,
  lingoKeys,
} from '@/lib/queries/lingo'

import { QuizStep } from './quiz-step'
import { WordStep } from './word-step'
import { WritingResult, WritingStep } from './writing-step'

/** The 15-minute session (ADR 0045): one step at a time, resumed at the first unfinished one. */
export function DailySession({ exam }: { exam: string }) {
  const queryClient = useQueryClient()
  const { data: plan } = useQuery(dailyQueryOptions(exam))
  const [saving, setSaving] = useState(false)
  if (!plan) return null

  const { input, fix } = plan
  const labels: Record<DailyStepId, { title: string; minutes: number }> = {
    WORDS: { title: 'Ôn từ', minutes: 4 },
    INPUT: { title: input ? partLabel(input) : 'Nghe, đọc', minutes: 5 },
    WRITE: { title: 'Nói, viết', minutes: 4 },
    FIX: { title: fix?.lesson ? 'Ngữ pháp' : 'Sửa câu sai', minutes: 2 },
  }
  const current = plan.steps.find((step) => !step.done)?.id

  async function finish(step: DailyStepId) {
    setSaving(true)
    try {
      const res = await finishDailyStep(exam, step)
      if (res.errors) {
        toast.error('Không lưu được', { description: res.errors.join(' · ') })
        return
      }
      // The next step needs what this one changed (the words just reviewed)
      await queryClient.invalidateQueries({ queryKey: lingoKeys.all })
    } catch {
      toast.error('Không kết nối được máy chủ')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">
          Buổi học hôm nay
        </h1>
        <p className="text-muted-foreground">
          Khoảng 15 phút. Thoát giữa chừng cũng không sao, lần sau học tiếp từ
          phần đang dở.
        </p>
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {plan.steps.map(({ id, done }) => (
          <li
            key={id}
            aria-current={id === current ? 'step' : undefined}
            className={cn(
              `flex items-center justify-between gap-2 rounded-lg border px-3
              py-2 text-sm`,
              id === current
                ? 'border-primary font-medium'
                : 'text-muted-foreground',
            )}
          >
            {labels[id].title}
            {done ? (
              <CircleCheck
                role="img"
                aria-label="Đã xong"
                className="size-4 text-emerald-600 dark:text-emerald-400"
              />
            ) : (
              <span className="text-xs font-normal text-muted-foreground">
                {labels[id].minutes} phút
              </span>
            )}
          </li>
        ))}
      </ol>

      {current === 'WORDS' && (
        <WordStep
          cards={plan.cards}
          saving={saving}
          onDone={() => void finish('WORDS')}
        />
      )}
      {current === 'INPUT' && (
        <QuizStep
          key="INPUT"
          exam={exam}
          step="INPUT"
          title={
            input === 'READING' ? 'Đọc một đoạn ngắn' : 'Nghe một đoạn ngắn'
          }
          description="Nắm ý chính trước, rồi trả lời câu hỏi."
          saving={saving}
          onDone={() => void finish('INPUT')}
        />
      )}
      {current === 'WRITE' && (
        <WritingStep
          exam={exam}
          words={plan.writing.words}
          saving={saving}
          onDone={() => void finish('WRITE')}
        />
      )}
      {current === 'FIX' && (
        <QuizStep
          key="FIX"
          exam={exam}
          step="FIX"
          title={fix?.lesson ? fix.lesson.title : 'Làm lại câu bạn từng sai'}
          description={
            fix?.lesson
              ? 'Bạn chưa có câu sai nào từ hôm trước, nên học trước vài câu của bài tiếp theo.'
              : 'Nhớ lại vì sao lần trước sai, rồi chọn lại.'
          }
          href={fix?.lesson ? lessonsHref(exam, fix.lesson.id) : undefined}
          saving={saving}
          onDone={() => void finish('FIX')}
        />
      )}
      {!current && (
        <section
          className="flex flex-col items-center gap-3 rounded-2xl border bg-card
            p-10 text-center shadow-xs"
        >
          <h2 className="text-xl font-medium">
            {plan.steps.length
              ? 'Xong buổi học hôm nay'
              : 'Hôm nay chưa có gì để học'}
          </h2>
          <p className="text-sm text-muted-foreground">
            {plan.steps.length
              ? 'Hẹn bạn ngày mai. Còn thời gian thì học thêm một bài.'
              : 'Khoá này chưa có nội dung.'}
          </p>
          {plan.writing.text && (
            <div className="w-full border-t pt-4 text-left">
              <WritingResult
                text={plan.writing.text}
                feedback={plan.writing.feedback}
                words={plan.writing.words}
              />
            </div>
          )}
          <Link
            href={lessonsHref(exam)}
            className={buttonVariants({ variant: 'outline' })}
          >
            Xem bài học
          </Link>
        </section>
      )}
    </>
  )
}
