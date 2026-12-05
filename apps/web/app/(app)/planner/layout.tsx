import type { Metadata } from 'next'

import { appById } from '@/lib/apps'
import { currentUser } from '@/lib/current-user'

import { PlannerNav } from './_components/planner-nav'

export const metadata: Metadata = { title: appById('planner').name }

/** Planner: tasks, habits, journal and notes (docs/product/planner.md). */
export default async function PlannerLayout({
  children,
}: LayoutProps<'/planner'>) {
  return <PlannerNav user={await currentUser()}>{children}</PlannerNav>
}
