'use client'

import {
  CalendarDays,
  LayoutDashboard,
  NotebookPen,
  Repeat,
  StickyNote,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

const PLANNER_GROUPS: SectionGroup[] = [
  {
    label: 'Kế hoạch',
    links: [
      { href: '/planner', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/planner/tasks', label: 'Lịch & Kanban', icon: CalendarDays },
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
  user: User | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Planner" groups={PLANNER_GROUPS} user={user}>
      {children}
    </SectionNav>
  )
}
