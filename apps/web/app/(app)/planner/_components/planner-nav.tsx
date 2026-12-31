'use client'

import {
  CalendarDays,
  FileText,
  ListChecks,
  NotebookPen,
  Repeat,
  StickyNote,
  Sun,
} from 'pulsoicon-react'

import type { Me } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

import { CommandPalette } from './command-palette'

const PLANNER_GROUPS: SectionGroup[] = [
  {
    label: 'Kế hoạch',
    links: [
      { href: '/planner', label: 'Hôm nay', icon: Sun },
      { href: '/planner/calendar', label: 'Lịch', icon: CalendarDays },
      { href: '/planner/all', label: 'Tất cả việc', icon: ListChecks },
      { href: '/planner/review', label: 'Nhìn lại tuần', icon: FileText },
    ],
  },
  {
    label: 'Mỗi ngày',
    links: [
      { href: '/planner/habits', label: 'Thói quen', icon: Repeat },
      { href: '/planner/journal', label: 'Nhật ký', icon: NotebookPen },
      { href: '/planner/notes', label: 'Ghi chú', icon: StickyNote },
    ],
  },
]

/** Planner sections as a sidebar around the page. */
export function PlannerNav({
  user,
  children,
}: {
  user: Me | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Planner" groups={PLANNER_GROUPS} user={user}>
      <CommandPalette />
      {children}
    </SectionNav>
  )
}
