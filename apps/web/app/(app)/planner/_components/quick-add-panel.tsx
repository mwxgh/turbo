'use client'

import { useState } from 'react'

import { Plus } from 'pulsoicon-react'

import { Badge } from '@repo/ui/components/badge'
import { Button } from '@repo/ui/components/button'
import { Input } from '@repo/ui/components/input'

import { createTask } from '@/app/(app)/planner/actions'
import { usePlannerWrite } from '@/app/(app)/planner/use-planner-mutations'
import { todayKey } from '@/lib/planner'
import { parseQuickAdd } from '@/lib/planner-quick-add'

/** "Hôm nay bạn muốn làm gì?": one line in Vietnamese becomes a task (day, time, length, priority). */
export function QuickAddPanel() {
  const write = usePlannerWrite()
  const [text, setText] = useState('')
  const parsed = text.trim() ? parseQuickAdd(text, todayKey()) : null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!parsed?.title) return
    const res = await write(
      createTask({
        title: parsed.title,
        date: parsed.date,
        startMinute: parsed.startMinute,
        durationMinutes: parsed.durationMinutes,
        priority: parsed.priority,
        repeat: parsed.repeat,
      }),
      { success: 'Đã thêm việc', error: 'Không thêm được việc' },
    )
    if (!res.errors) setText('')
  }

  return (
    <form
      id="them-viec"
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-3"
    >
      <div className="flex gap-2">
        <Input
          aria-label="Hôm nay bạn muốn làm gì?"
          placeholder="VD: họp nhóm 9h sáng mai !cao"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" disabled={!parsed?.title}>
          <Plus aria-hidden="true" /> Thêm
        </Button>
      </div>
      {parsed && (
        <p
          className="flex flex-wrap items-center gap-2 text-sm
            text-muted-foreground"
        >
          Tôi hiểu:
          <Badge variant="outline">{parsed.title || '(chưa có tên)'}</Badge>
          {parsed.parts.map((part) => (
            <Badge key={part} variant="secondary">
              {part}
            </Badge>
          ))}
        </p>
      )}
    </form>
  )
}
