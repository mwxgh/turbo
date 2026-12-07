'use client'

import { Frown, Meh, type PulsoIcon, Smile } from 'pulsoicon-react'

import type { PlannerMood } from '@repo/types'
import { Button } from '@repo/ui/components/button'
import { cn } from '@repo/ui/lib/utils'

import { COLORS } from '@/lib/planner'

export const MOOD_ICONS: Record<PlannerMood, PulsoIcon> = {
  GREAT: Smile,
  OKAY: Meh,
  TOUGH: Frown,
}

/** A row of choices, one picked (status, priority, mood). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; icon?: PulsoIcon }[]
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-lg bg-muted p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            `flex flex-1 items-center justify-center gap-1.5 rounded-md px-2
            py-1 text-xs font-medium whitespace-nowrap transition-all`,
            value === option.value
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.icon && <option.icon aria-hidden="true" className="size-4" />}
          {option.label}
        </button>
      ))}
    </div>
  )
}

/** The planner palette as round swatches. */
export function ColorPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div role="radiogroup" aria-label="Màu" className="flex gap-2">
      {Object.entries(COLORS).map(([key, color]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-label={key}
          aria-checked={value === key}
          onClick={() => onChange(key)}
          className={cn(
            `size-7 rounded-full ring-offset-2 ring-offset-popover
            transition-transform hover:scale-110`,
            color.dot,
            value === key && 'ring-2 ring-foreground/70',
          )}
        />
      ))}
    </div>
  )
}

/** The form's submit error (API messages), under the fields. */
export function SubmitError({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null
}

/** Previous / next page of a planner list (journal, notes); nothing when it fits one page. */
export function ListPager({
  page,
  totalPages,
  onPage,
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
}) {
  if (totalPages <= 1) return null
  return (
    <nav
      aria-label="Phân trang"
      className="flex items-center justify-center gap-3 text-sm"
    >
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Trang trước
      </Button>
      <span className="text-muted-foreground tabular-nums">
        {page} / {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
      >
        Trang sau
      </Button>
    </nav>
  )
}
