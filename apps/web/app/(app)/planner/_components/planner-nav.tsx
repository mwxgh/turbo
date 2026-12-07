'use client'

import {
  CalendarDays,
  FileText,
  History,
  LayoutDashboard,
  ListChecks,
  NotebookPen,
  Repeat,
  StickyNote,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

import { CommandPalette } from './command-palette'

const PLANNER_GROUPS: SectionGroup[] = [
  {
    label: 'Kế hoạch',
    links: [
      { href: '/planner', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/planner/tasks', label: 'Lịch & Kanban', icon: CalendarDays },
    ],
  },
  {
    label: 'Theo dõi',
    links: [
      { href: '/planner/list', label: 'Danh sách', icon: ListChecks },
      { href: '/planner/activity', label: 'Hoạt động', icon: History },
      { href: '/planner/report', label: 'Báo cáo tuần', icon: FileText },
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
      <CommandPalette />
      {children}
    </SectionNav>
  )
}
