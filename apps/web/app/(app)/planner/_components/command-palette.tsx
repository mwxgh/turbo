'use client'

import { useEffect, useMemo, useState } from 'react'

import { useRouter } from 'next/navigation'

import { Search } from 'pulsoicon-react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'
import { Input } from '@repo/ui/components/input'

import { todayKey } from '@/lib/planner'

interface Command {
  id: string
  label: string
  href: string
  keys?: string
}

const COMMANDS: Command[] = [
  {
    id: 'add',
    label: 'Thêm việc nhanh',
    href: '/planner#them-viec',
    keys: 'N',
  },
  {
    id: 'today',
    label: 'Lịch hôm nay',
    href: `/planner/tasks?view=day`,
    keys: 'T',
  },
  {
    id: 'week',
    label: 'Lịch tuần',
    href: '/planner/tasks?view=week',
    keys: '2',
  },
  {
    id: 'month',
    label: 'Lịch tháng',
    href: '/planner/tasks?view=month',
    keys: '3',
  },
  {
    id: 'board',
    label: 'Kanban',
    href: '/planner/tasks?view=board',
    keys: '4',
  },
  { id: 'list', label: 'Danh sách việc', href: '/planner/list' },
  { id: 'activity', label: 'Hoạt động', href: '/planner/activity' },
  { id: 'report', label: 'Báo cáo tuần', href: '/planner/report' },
  { id: 'habits', label: 'Thói quen', href: '/planner/habits' },
  { id: 'journal', label: 'Nhật ký', href: '/planner/journal' },
  { id: 'notes', label: 'Ghi chú', href: '/planner/notes' },
]

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

/** True while the keys go to a text field, a dialog or a menu (shortcuts stay quiet then). */
function typing(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.closest(
        '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]',
      ) !== null)
  )
}

/**
 * Ctrl/⌘+K: jump to a page or search the tasks. Single keys when not typing: N add, T today,
 * 2/3/4 week / month / board.
 */
export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)

  const items = useMemo(() => {
    const q = fold(query.trim())
    const found = COMMANDS.filter((c) => fold(c.label).includes(q))
    return query.trim()
      ? [
          ...found,
          {
            id: 'search',
            label: `Tìm “${query.trim()}” trong danh sách việc`,
            href: `/planner/list?keyword=${encodeURIComponent(query.trim())}`,
          },
        ]
      : found
  }, [query])

  function go(command: Command) {
    setOpen(false)
    setQuery('')
    router.push(
      command.id === 'today'
        ? `/planner/tasks?view=day&date=${todayKey()}`
        : command.href,
    )
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
        return
      }
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.isComposing ||
        typing(event.target)
      )
        return
      const command = COMMANDS.find((c) => c.keys === event.key.toUpperCase())
      if (command) {
        event.preventDefault()
        go(command)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `go` only uses stable setters and the router
  }, [])

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (!value) setQuery('')
      }}
    >
      <DialogContent className="gap-3 p-4">
        <DialogHeader>
          <DialogTitle>Lệnh nhanh</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2
              text-muted-foreground"
          />
          <Input
            autoFocus
            aria-label="Tìm lệnh hoặc việc"
            placeholder="Gõ để tìm trang hoặc việc…"
            className="pl-9"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((i) => Math.min(i + 1, items.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter' && items[active]) {
                e.preventDefault()
                go(items[active])
              }
            }}
          />
        </div>
        <ul className="flex max-h-72 flex-col overflow-auto">
          {items.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => go(item)}
                onMouseEnter={() => setActive(index)}
                className={`flex w-full items-center justify-between rounded-md
                px-3 py-2 text-left text-sm ${
                  index === active ? 'bg-muted' : ''
                }`}
              >
                <span>{item.label}</span>
                {item.keys && (
                  <kbd className="text-xs text-muted-foreground">
                    {item.keys}
                  </kbd>
                )}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
