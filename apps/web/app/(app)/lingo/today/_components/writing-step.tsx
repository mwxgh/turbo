'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'

import { Loader2, Mic, Square } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import { toast } from '@repo/ui/components/sonner'
import { Textarea } from '@repo/ui/components/textarea'

import { sendDailyWriting } from '@/lib/lingo-actions'
import type { DailyPlan, WritingFeedback } from '@/lib/queries/lingo'

/** The part of the Web Speech API used here (not in lib.dom; Chrome, Edge and Safari have it). */
interface Recognition {
  lang: string
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }>>
      }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

const MAX_LENGTH = 500

/** Two or three sentences with today's words, spoken or typed; the AI model corrects them. */
export function WritingStep({
  exam,
  words,
  saving,
  onDone,
}: {
  exam: string
  words: DailyPlan['writing']['words']
  saving: boolean
  onDone: () => void
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<{ feedback: WritingFeedback | null }>()
  const [listening, setListening] = useState(false)
  const recognition = useRef<Recognition>(undefined)
  useEffect(() => () => recognition.current?.abort(), [])

  function dictate() {
    if (listening) {
      recognition.current?.stop()
      return
    }
    const w = window as RecognitionWindow
    const Speech = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!Speech) {
      toast.error('Trình duyệt này không nhận giọng nói', {
        description: 'Bạn gõ câu trả lời nhé, hoặc dùng Chrome, Edge, Safari.',
      })
      return
    }
    const r = new Speech()
    r.lang = 'en-US'
    r.onresult = ({ results }) => {
      const said = Array.from(results, (x) => x[0]!.transcript).join(' ')
      setText((t) => `${t} ${said}`.trim().slice(0, MAX_LENGTH))
    }
    r.onerror = ({ error }) => {
      if (error !== 'aborted')
        toast.error(
          error === 'not-allowed'
            ? 'Chưa được phép dùng micro'
            : 'Không nghe rõ, bạn thử lại nhé',
        )
    }
    r.onend = () => setListening(false)
    recognition.current = r
    r.start()
    setListening(true)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    recognition.current?.abort()
    setBusy(true)
    try {
      const res = await sendDailyWriting(exam, text.trim())
      if (res.data) setSent(res.data)
      else
        toast.error('Không gửi được', {
          description: res.errors?.join(' · '),
        })
    } catch {
      toast.error('Không kết nối được máy chủ')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      aria-labelledby="write-heading"
      className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-xs"
    >
      <div className="flex flex-col gap-1">
        <h2 id="write-heading" className="text-xl font-medium">
          Kể cho một người bạn
        </h2>
        <p className="text-sm text-muted-foreground">
          Nói hoặc viết 2–3 câu tiếng Anh về chính bạn, dùng ít nhất 2 từ dưới
          đây.
        </p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {words.map((word) => (
          <li key={word.id} className="rounded-lg border px-3 py-1.5 text-sm">
            <span lang="en" className="font-medium">
              {word.term}
            </span>{' '}
            <span className="text-muted-foreground">{word.meaningVi}</span>
          </li>
        ))}
      </ul>

      {!sent ? (
        <form
          onSubmit={(event) => void submit(event)}
          className="flex flex-col gap-3"
        >
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={MAX_LENGTH}
            rows={4}
            lang="en"
            aria-label="Câu của bạn"
            disabled={busy}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || listening || !text.trim()}>
              {busy && (
                <Loader2
                  aria-hidden
                  className="animate-spin motion-reduce:animate-none"
                />
              )}
              {busy ? 'Đang sửa bài' : 'Gửi bài'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={dictate}
            >
              <Square aria-hidden className={listening ? '' : 'hidden'} />
              <Mic aria-hidden className={listening ? 'hidden' : ''} />
              {listening ? 'Dừng' : 'Nói'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Khi bạn bấm Nói, trình duyệt có thể gửi giọng nói tới dịch vụ nhận
            dạng của hãng trình duyệt.
          </p>
        </form>
      ) : (
        <div role="status" className="flex flex-col gap-4">
          <WritingResult text={text} feedback={sent.feedback} words={words} />
          <Button className="self-start" disabled={saving} onClick={onDone}>
            Sang phần tiếp theo
          </Button>
        </div>
      )}
    </section>
  )
}

/** What the learner wrote, with the correction (or examples to compare with). */
export function WritingResult({
  text,
  feedback,
  words,
}: {
  text: string
  feedback: WritingFeedback | null
  words: DailyPlan['writing']['words']
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm text-muted-foreground">Bài của bạn</h3>
        <p lang="en" className="whitespace-pre-line">
          {text}
        </p>
      </div>
      {feedback ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm text-muted-foreground">AI sửa lại</h3>
          <p lang="en" className="font-medium whitespace-pre-line">
            {feedback.corrected}
          </p>
          {feedback.notes.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {feedback.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            AI có thể sửa sai. Chỗ nào chưa rõ, bạn hỏi thêm ở mục Hỏi AI.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm text-muted-foreground">
            Đã lưu, nhưng AI chưa sửa được bài này. Bạn so với câu mẫu nhé:
          </h3>
          <ul lang="en" className="list-disc space-y-1 pl-5">
            {words.map(
              (word) => word.example && <li key={word.id}>{word.example}</li>,
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
