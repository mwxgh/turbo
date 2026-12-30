'use client'

import { usePathname, useSearchParams } from 'next/navigation'

import {
  BookOpen,
  BookX,
  Dumbbell,
  FilePenLine,
  FileStack,
  History,
  Languages,
  LayoutDashboard,
  MessagesSquare,
  Repeat,
  Route,
} from 'pulsoicon-react'

import type { Me } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'
import { DEFAULT_EXAM } from '@/lib/lingo'

const LINGO_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [
      {
        href: `/lingo?exam=${DEFAULT_EXAM}`,
        label: 'Tổng quan',
        icon: LayoutDashboard,
      },
      { href: '/lingo/roadmap', label: 'Lộ trình', icon: Route },
      { href: '/lingo/lessons', label: 'Bài học', icon: BookOpen },
      { href: '/lingo?lang=en', label: 'Đổi khoá học', icon: Languages },
    ],
  },
  {
    label: 'Luyện thi',
    links: [
      {
        href: `/lingo/${DEFAULT_EXAM}/tests`,
        label: 'Đề thi',
        icon: FileStack,
      },
      { href: `/lingo/${DEFAULT_EXAM}`, label: 'Luyện tập', icon: Dumbbell },
      {
        href: `/lingo/${DEFAULT_EXAM}/mistakes`,
        label: 'Sổ câu sai',
        icon: BookX,
      },
      { href: '/lingo/history', label: 'Lịch sử', icon: History },
    ],
  },
  {
    label: 'Ôn tập',
    links: [
      { href: '/lingo/review', label: 'Ôn từ vựng', icon: Repeat },
      { href: '/lingo/chat', label: 'Hỏi AI', icon: MessagesSquare },
    ],
  },
]

/** Before a course is chosen: nothing of a course to open yet. */
const PICKER_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [{ href: '/lingo', label: 'Chọn ngôn ngữ', icon: Languages }],
  },
]

const TEACH_GROUP: SectionGroup = {
  label: 'Quản trị',
  links: [{ href: '/teach', label: 'Khu ra đề', icon: FilePenLine }],
}

/** Lingo sections as a sidebar around the page; admins also get the teacher site. */
export function LingoNav({
  user,
  children,
}: {
  user: Me | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const picking = pathname === '/lingo' && !searchParams.has('exam')
  const groups = picking ? PICKER_GROUPS : LINGO_GROUPS
  return (
    <SectionNav
      label="Lingo"
      groups={user?.role === 'ADMIN' ? [...groups, TEACH_GROUP] : groups}
      user={user}
    >
      {children}
    </SectionNav>
  )
}
