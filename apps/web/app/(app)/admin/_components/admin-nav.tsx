'use client'

import {
  FilePenLine,
  Layers,
  LayoutDashboard,
  Megaphone,
  Server,
  Users,
} from 'pulsoicon-react'

import type { User } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'

export const ADMIN_GROUPS: SectionGroup[] = [
  {
    label: 'Quản trị',
    links: [
      { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
      { href: '/admin/users', label: 'Người dùng', icon: Users },
      { href: '/admin/queues', label: 'Hàng đợi', icon: Layers },
      { href: '/admin/system', label: 'Lịch chạy & hệ thống', icon: Server },
      { href: '/admin/notifications', label: 'Thông báo', icon: Megaphone },
    ],
  },
  {
    label: 'Quản trị từng app',
    links: [{ href: '/teach', label: 'Lingo Teach', icon: FilePenLine }],
  },
]

/** Admin sections as a sidebar around the page (ADR 0036). */
export function AdminNav({
  user,
  children,
}: {
  user: User | null
  children: React.ReactNode
}) {
  return (
    <SectionNav label="Quản trị" groups={ADMIN_GROUPS} user={user}>
      {children}
    </SectionNav>
  )
}
