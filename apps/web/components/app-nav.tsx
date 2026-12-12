'use client'

import { useState } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Coffee } from 'pulsoicon-react'

import type { Me } from '@repo/types'
import { ModeToggle } from '@repo/ui/components/mode-toggle'
import { Separator } from '@repo/ui/components/separator'
import { cn } from '@repo/ui/lib/utils'

import { NotificationBell } from '@/components/notification-bell'
import { SupportDialog } from '@/components/support-dialog'
import { UserMenu } from '@/components/user-menu'
import { appOf, launcherApps } from '@/lib/apps'
import { supportUrl } from '@/lib/support'

const ITEM = `flex h-8 items-center gap-2 rounded-md px-2 text-sm
  text-muted-foreground outline-none hover:bg-muted hover:text-foreground
  focus-visible:ring-3 focus-visible:ring-ring/50`

/**
 * The apps as top-bar links (icon always, name from `lg` up; the current one marked), then
 * Support: Ko-fi's donation panel in a modal.
 */
function AppNav({ user }: { user: Me }) {
  const current = appOf(usePathname())?.id
  const support = supportUrl()
  const [supportOpen, setSupportOpen] = useState(false)
  return (
    <nav aria-label="Ứng dụng">
      <ul className="flex items-center gap-1">
        {launcherApps(user.role === 'ADMIN')
          .filter((app) => app.status === 'ready')
          .map(({ id, name, href, icon: Icon }) => (
            <li key={id}>
              <Link
                href={href}
                title={name}
                aria-current={id === current ? 'page' : undefined}
                className={cn(
                  ITEM,
                  id === current && 'bg-muted font-medium text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                <span className="sr-only lg:not-sr-only">{name}</span>
              </Link>
            </li>
          ))}
        {support && (
          <li>
            <button
              type="button"
              title="Support"
              className={ITEM}
              onClick={() => setSupportOpen(true)}
            >
              <Coffee aria-hidden="true" className="size-4" />
              <span className="sr-only lg:not-sr-only">Support</span>
            </button>
            <SupportDialog
              url={support}
              open={supportOpen}
              onOpenChange={setSupportOpen}
            />
          </li>
        )}
      </ul>
    </nav>
  )
}

/**
 * The right end of every top bar (app header and SectionNav): apps, notifications, theme,
 * account. The same element at the same place, so nothing moves when you change app.
 */
export function HeaderEnd({ user }: { user: Me | null }) {
  return (
    <div className="ml-auto flex items-center gap-1">
      {user && (
        <>
          <AppNav user={user} />
          <Separator orientation="vertical" className="mx-2 h-5!" />
          <NotificationBell />
        </>
      )}
      <ModeToggle />
      {user && (
        <span className="ml-1 flex">
          <UserMenu user={user} />
        </span>
      )}
    </div>
  )
}
