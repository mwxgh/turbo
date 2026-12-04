'use client'

import {
  BookOpen,
  Cloud,
  Code,
  Cpu,
  Database,
  FolderPlus,
  Layers,
  LayoutDashboard,
  type PulsoIcon,
  Puzzle,
  Route,
  ShieldCheck,
  Wrench,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'
import { CATEGORIES, type CategoryInfo } from '@/lib/studio'

const CATEGORY_ICONS: Record<CategoryInfo['segment'], PulsoIcon> = {
  languages: Code,
  frameworks: Layers,
  patterns: Puzzle,
  fundamentals: BookOpen,
  tools: Wrench,
  databases: Database,
  devops: Cloud,
  'computer-science': Cpu,
  security: ShieldCheck,
}

const STUDIO_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [
      { href: '/studio', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/studio/roadmaps', label: 'Lộ trình', icon: Route },
    ],
  },
  {
    label: 'Chủ đề',
    links: CATEGORIES.map((c) => ({
      href: `/studio/${c.segment}`,
      label: c.label,
      icon: CATEGORY_ICONS[c.segment],
    })),
  },
  {
    label: 'Công cụ',
    links: [
      { href: '/studio/generator', label: 'Tạo project', icon: FolderPlus },
    ],
  },
]

/** Studio sections as a sidebar around the page. */
export function StudioNav({
  user,
  children,
}: {
  user: User | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Studio" groups={STUDIO_GROUPS} user={user}>
      {children}
    </SectionNav>
  )
}
