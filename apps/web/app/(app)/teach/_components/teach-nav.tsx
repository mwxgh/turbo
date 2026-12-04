'use client'

import {
  BookOpen,
  ExternalLink,
  FilePlus2,
  FileStack,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Upload,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

const TEACH_GROUPS: SectionGroup[] = [
  {
    label: 'Khu ra đề',
    links: [
      { href: '/teach', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/teach/tests', label: 'Bộ đề', icon: FileStack },
      { href: '/teach/lessons', label: 'Bài học', icon: BookOpen },
      { href: '/teach/items', label: 'Ngân hàng câu hỏi', icon: ListChecks },
      { href: '/teach/ai', label: 'Sinh bằng AI', icon: FilePlus2 },
      { href: '/teach/import', label: 'Nhập dữ liệu', icon: Upload },
      { href: '/teach/announcements', label: 'Thông báo', icon: Megaphone },
    ],
  },
  {
    label: 'Lingo',
    links: [{ href: '/lingo', label: 'Trang học viên', icon: ExternalLink }],
  },
]

/** Teacher site sections as a sidebar around the page. */
export function TeachNav({
  user,
  children,
}: {
  user: User | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Ra đề" groups={TEACH_GROUPS} user={user}>
      {children}
    </SectionNav>
  )
}
