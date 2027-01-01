import Link from 'next/link'

import { buttonVariants } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import { ArrowRight } from '@/components/icons'
import { LANGUAGES, type Language, teachHref } from '@/lib/lingo'
import type { ExamSummary } from '@/lib/queries/lingo'

const CARD = 'flex h-full items-center gap-4 rounded-xl border p-5'
const CARD_LINK = cn(
  CARD,
  `bg-card shadow-xs transition-colors outline-none hover:bg-muted/50
  focus-visible:ring-3 focus-visible:ring-ring/50`,
)

/** Step 1: the languages; a returning learner goes straight on with the last course. */
export function LanguagePicker({
  exams,
  last,
}: {
  exams: ExamSummary[]
  last?: ExamSummary
}) {
  return (
    <>
      <div className="flex flex-col items-start gap-4">
        <h1 className="text-3xl font-medium tracking-tight text-balance">
          Bạn muốn học tiếng gì?
        </h1>
        {last && (
          <Link
            href={`/lingo?exam=${last.code}`}
            className={buttonVariants({ size: 'lg' })}
          >
            Học tiếp: {last.name}
            <ArrowRight aria-hidden="true" />
          </Link>
        )}
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {LANGUAGES.map((language) => {
          const courses = exams.filter((e) => e.language === language.code)
          const open = courses.filter((e) => e.available).length
          return (
            <li key={language.code}>
              <Link href={`/lingo?lang=${language.code}`} className={CARD_LINK}>
                <span
                  aria-hidden="true"
                  lang={language.code}
                  className="flex size-12 shrink-0 items-center justify-center
                    rounded-lg bg-rose-500/10 text-xl font-medium text-rose-700
                    dark:bg-rose-400/15 dark:text-rose-300"
                >
                  {language.glyph}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-lg font-medium">{language.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {open ? `${open} khoá đang mở` : 'Đang chuẩn bị'}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

/**
 * Step 2: the courses of a language. One that is not open yet is shown but cannot be entered;
 * admins open its teacher pages to prepare it.
 */
export function CoursePicker({
  language,
  exams,
  admin = false,
}: {
  language: Language
  exams: ExamSummary[]
  admin?: boolean
}) {
  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Link
          href="/lingo"
          className="text-sm text-muted-foreground underline-offset-4
            hover:text-foreground hover:underline"
        >
          Đổi ngôn ngữ
        </Link>
        <h1 className="text-3xl font-medium tracking-tight">{language.name}</h1>
        <p className="text-muted-foreground">Chọn khoá bạn muốn học.</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {exams
          .filter((e) => e.language === language.code)
          .map((exam) => (
            <li key={exam.code}>
              {exam.available ? (
                <Link
                  href={`/lingo?exam=${exam.code}`}
                  className={cn(CARD_LINK, 'justify-between')}
                >
                  <span className="text-lg font-medium">{exam.name}</span>
                  <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
                </Link>
              ) : admin ? (
                <Link
                  href={teachHref(exam.code)}
                  className={cn(CARD_LINK, 'justify-between border-dashed')}
                >
                  <span className="text-lg font-medium">{exam.name}</span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    Chưa mở · Khu ra đề
                  </span>
                </Link>
              ) : (
                <div
                  className={cn(
                    CARD,
                    'justify-between border-dashed text-muted-foreground',
                  )}
                >
                  <span className="text-lg font-medium">{exam.name}</span>
                  <span className="shrink-0 text-sm">Đang chuẩn bị</span>
                </div>
              )}
            </li>
          ))}
      </ul>
    </>
  )
}
