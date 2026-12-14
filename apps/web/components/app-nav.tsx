'use client'

import { useState } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Coffee, House, Menu } from 'pulsoicon-react'

import type { Me } from '@repo/types'
import { Button } from '@repo/ui/components/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/ui/components/dropdown-menu'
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
 * Below `md`, in place of the apps in the bar: a menu button at the left of the top bar that
 * drops down the home page (news), the apps and Support.
 */
export function AppMenu({ user }: { user: Me | null }) {
  const pathname = usePathname()
  const current = appOf(pathname)?.id
  const support = supportUrl()
  const [supportOpen, setSupportOpen] = useState(false)
  if (!user) return null
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="-ml-2 md:hidden"
              aria-label="Menu ứng dụng"
            />
          }
        >
          <Menu aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-56">
          <DropdownMenuItem
            render={
              <Link
                href="/"
                aria-current={pathname === '/' ? 'page' : undefined}
              />
            }
            className={cn(pathname === '/' && 'bg-muted font-medium')}
          >
            <House aria-hidden="true" />
            Trang chủ
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>Ứng dụng</DropdownMenuLabel>
            {launcherApps(user.role === 'ADMIN')
              .filter((app) => app.status === 'ready')
              .map(({ id, name, href, icon: Icon }) => (
                <DropdownMenuItem
                  key={id}
                  render={
                    <Link
                      href={href}
                      aria-current={id === current ? 'page' : undefined}
                    />
                  }
                  className={cn(id === current && 'bg-muted font-medium')}
                >
                  <Icon aria-hidden="true" />
                  {name}
                </DropdownMenuItem>
              ))}
          </DropdownMenuGroup>
          {support && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setSupportOpen(true)}>
                <Coffee aria-hidden="true" />
                Support
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {support && (
        <SupportDialog
          url={support}
          open={supportOpen}
          onOpenChange={setSupportOpen}
        />
      )}
    </>
  )
}

/**
 * The right end of every top bar (app header and SectionNav): apps, notifications, theme,
 * account. The same element at the same place, so nothing moves when you change app. Below
 * `md` only the account stays: the apps move to `AppMenu`, bell and theme into `UserMenu`.
 */
export function HeaderEnd({ user }: { user: Me | null }) {
  return (
    <div className="ml-auto flex items-center gap-1">
      {user && (
        <div className="hidden items-center gap-1 md:flex">
          <AppNav user={user} />
          <Separator
            orientation="vertical"
            className="mx-2 h-5! self-center!"
          />
          <NotificationBell />
          <ModeToggle />
        </div>
      )}
      {!user && <ModeToggle />}
      {user && (
        <span className="ml-1 flex">
          <UserMenu user={user} />
        </span>
      )}
    </div>
  )
}
