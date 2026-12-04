import type { Metadata } from 'next'

import { appById } from '@/lib/apps'
import { currentUser } from '@/lib/current-user'

import { StudioNav } from './_components/studio-nav'

export const metadata: Metadata = { title: appById('studio').name }

/** Studio: learn programming, and generate a project (docs/product/studio.md). */
export default async function StudioLayout({
  children,
}: LayoutProps<'/studio'>) {
  return <StudioNav user={await currentUser()}>{children}</StudioNav>
}
