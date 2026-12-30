'use client'

import { type FormEvent, useState } from 'react'

import { Volume2 } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { Input } from '@repo/ui/components/input'
import { toast } from '@repo/ui/components/sonner'

import { markCardKnown, reviewCard } from '@/lib/lingo-actions'
import type { ReviewCard } from '@/lib/queries/lingo'
import { canSpeak, speak } from '@/lib/speech'

/** Same word, whatever the case, spacing or apostrophe style. */
export const sameTerm = (typed: string, term: string) => {
  const plain = (text: string) =>
    text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/’/g, "'")
  return plain(typed) === plain(term)
}

/** The example with the word blanked out; null when it does not contain it as such ("lent"). */
export function clozeOf(example: string | null, term: string) {
  if (!example) return null
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const blanked = example.replace(new RegExp(`\\b${escaped}\\w*`, 'gi'), '____')
  return blanked === example ? null : blanked
}

interface Turn {
  card: ReviewCard
  /** A new word is shown first, then typed at the end of the queue */
  mode: 'learn' | 'type'
}

const say = (text: string) => speak([{ speaker: 'W', text }], () => {})

/**
 * Words by active recall: the learner types the English word from its meaning. Right = FSRS Good,
 * wrong = Again, and the word comes back at the end of the step.
 */
export function WordStep({
  cards,
  saving,
  onDone,
}: {
  cards: ReviewCard[]
  saving: boolean
  onDone: () => void
}) {
  // Snapshot: the step works through it locally
  const [queue, setQueue] = useState<Turn[]>(() =>
    cards.map((card) => ({ card, mode: card.isNew ? 'learn' : 'type' })),
  )
  const [typed, setTyped] = useState('')
  const [result, setResult] = useState<'right' | 'wrong' | null>(null)
  const [busy, setBusy] = useState(false)

  const turn = queue[0]
  if (!turn)
    return (
      <section
        className="flex flex-col items-start gap-4 rounded-2xl border bg-card
          p-6 shadow-xs"
      >
        <h2 className="text-xl font-medium">Xong phần từ vựng</h2>
        <Button disabled={saving} onClick={onDone}>
          Sang phần tiếp theo
        </Button>
      </section>
    )
  const { card, mode } = turn
  const cloze = clozeOf(card.example, card.term)

  function next(back?: Turn) {
    setQueue((q) => (back ? [...q.slice(1), back] : q.slice(1)))
    setTyped('')
    setResult(null)
  }

  /** Runs a write; false (with a toast) when it was not saved. */
  async function save(write: () => ReturnType<typeof reviewCard>) {
    setBusy(true)
    try {
      const res = await write()
      if (!res.errors) return true
      toast.error('Không lưu được', { description: res.errors.join(' · ') })
    } catch {
      toast.error('Không kết nối được máy chủ')
    } finally {
      setBusy(false)
    }
    return false
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (result) {
      next(result === 'wrong' ? { card, mode: 'type' } : undefined)
      return
    }
    const right = sameTerm(typed, card.term)
    if (await save(() => reviewCard(card.id, right ? 3 : 1))) {
      setResult(right ? 'right' : 'wrong')
      if (canSpeak()) say(card.term)
    }
  }

  return (
    <section
      aria-label="Từ hiện tại"
      className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-xs"
    >
      <p className="text-sm text-muted-foreground tabular-nums">
        {mode === 'learn' ? 'Từ mới' : 'Gõ từ tiếng Anh'} · còn {queue.length}{' '}
        lượt
      </p>

      {mode === 'learn' ? (
        <>
          <Answer card={card} />
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy}
              onClick={() => next({ card, mode: 'type' })}
            >
              Đã xem, lát nữa gõ lại
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() =>
                void save(() => markCardKnown(card.id)).then(
                  (ok) => ok && next(),
                )
              }
            >
              Đã biết từ này
            </Button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2">
            <p className="text-2xl font-medium text-balance">
              {card.meaningVi}
              {card.pos && (
                <span className="text-base font-normal text-muted-foreground">
                  {' '}
                  ({card.pos})
                </span>
              )}
            </p>
            {cloze && !result && <p lang="en">{cloze}</p>}
          </div>
          {/* The input stays mounted after checking, so Enter goes on to the next word */}
          <Input
            key={`${card.id}-${queue.length}`}
            autoFocus
            readOnly={result !== null}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            aria-label="Từ tiếng Anh"
            placeholder={`Bắt đầu bằng "${card.term[0]}"`}
            aria-invalid={result === 'wrong'}
            lang="en"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 text-lg md:text-lg"
          />
          <div role="status" className="flex flex-col gap-3 empty:hidden">
            {result && (
              <>
                <p
                  className={
                    result === 'right'
                      ? 'font-medium text-emerald-700 dark:text-emerald-300'
                      : 'font-medium text-destructive'
                  }
                >
                  {result === 'right'
                    ? 'Đúng rồi'
                    : 'Chưa đúng, từ này sẽ quay lại ở cuối'}
                </p>
                <Answer card={card} />
              </>
            )}
          </div>
          <Button type="submit" disabled={busy} className="self-start">
            {result ? 'Tiếp' : typed.trim() ? 'Kiểm tra' : 'Không nhớ'}
          </Button>
        </form>
      )}
    </section>
  )
}

function Answer({ card }: { card: ReviewCard }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p lang="en" className="text-3xl font-semibold">
          {card.term}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Nghe ${card.term}`}
          onClick={() => say(card.term)}
        >
          <Volume2 aria-hidden />
        </Button>
      </div>
      <p className="text-muted-foreground">
        {[card.reading, card.meaningVi].filter(Boolean).join(' · ')}
      </p>
      {card.example && (
        <p>
          <span lang="en">{card.example}</span>
          {card.exampleVi && (
            <span className="block text-sm text-muted-foreground">
              {card.exampleVi}
            </span>
          )}
        </p>
      )}
    </div>
  )
}
