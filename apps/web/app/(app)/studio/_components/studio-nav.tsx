'use client'

import { LayoutDashboard, Library, RotateCcw, Route } from 'pulsoicon-react'

import type { Me } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

const STUDIO_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [
      { href: '/studio', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/studio/roadmaps', label: 'Lộ trình', icon: Route },
      { href: '/studio/library', label: 'Thư viện', icon: Library },
      { href: '/studio/review', label: 'Ôn tập', icon: RotateCcw },
    ],
  },
]

/** Studio sections as a sidebar around the page. */
export function StudioNav({
  user,
  children,
}: {
  user: Me | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Studio" groups={STUDIO_GROUPS} user={user}>
      {children}
    </SectionNav>
  )
}
