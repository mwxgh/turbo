'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { ChevronRight } from 'pulsoicon-react'

import type { Me } from '@repo/types'

import { AppMenu, HeaderEnd } from '@/components/app-nav'
import { Wordmark } from '@/components/wordmark'
import { appOf } from '@/lib/apps'

/** Signed-in pages without a SectionNav: home link and where you are, then the shared `HeaderEnd`. */
export function AppHeader({ user }: { user: Me | null }) {
  const app = appOf(usePathname())
  // Apps with sections show the account and theme in their own SectionNav
  if (app?.sections) return null
  return (
    <header
      className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur
        supports-backdrop-filter:bg-background/80"
    >
      <div className="flex h-14 w-full items-center gap-3 px-4">
        <AppMenu user={user} />
        <nav
          aria-label="Location"
          className="flex min-w-0 items-center gap-2 text-sm"
        >
          <Link
            href="/"
            aria-current={app ? undefined : 'page'}
            className="rounded-md outline-none focus-visible:ring-3
              focus-visible:ring-ring/50"
          >
            <Wordmark />
          </Link>
          {app && (
            <>
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground"
              />
              <span aria-current="page" className="truncate font-medium">
                {app.name}
              </span>
            </>
          )}
        </nav>
        <HeaderEnd user={user} />
      </div>
    </header>
  )
}
