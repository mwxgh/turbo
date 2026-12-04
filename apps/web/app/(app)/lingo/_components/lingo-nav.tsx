'use client'

import {
  BookOpen,
  BookX,
  Dumbbell,
  FilePenLine,
  FileStack,
  History,
  LayoutDashboard,
  MessagesSquare,
  Repeat,
  Route,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'
import { DEFAULT_EXAM } from '@/lib/lingo'

const LINGO_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [
      { href: '/lingo', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/lingo/roadmap', label: 'Lộ trình', icon: Route },
      { href: '/lingo/lessons', label: 'Bài học', icon: BookOpen },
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

const TEACH_GROUP: SectionGroup = {
  label: 'Quản trị',
  links: [{ href: '/teach', label: 'Khu ra đề', icon: FilePenLine }],
}

/** Lingo sections as a sidebar around the page; admins also get the teacher site. */
export function LingoNav({
  user,
  children,
}: {
  user: User | null
  children: React.ReactNode
}) {
  return (
    <SectionNav
      label="Lingo"
      groups={
        user?.role === 'ADMIN' ? [...LINGO_GROUPS, TEACH_GROUP] : LINGO_GROUPS
      }
      user={user}
    >
      {children}
    </SectionNav>
  )
}
