'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { ChevronRight, type PulsoIcon } from 'pulsoicon-react'

import type { Me } from '@repo/types'
import { Separator } from '@repo/ui/components/separator'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from '@repo/ui/components/sidebar'
import { cn } from '@repo/ui/lib/utils'

import { AppMenu, HeaderEnd } from '@/components/app-nav'
import { Wordmark } from '@/components/wordmark'
import { appOf } from '@/lib/apps'

export interface SectionGroup {
  label: string
  links: { href: string; label: string; icon: PulsoIcon }[]
}

/**
 * The link to mark: the longest href the path is or lies below; the first link
 * (the overview) only on itself. Queries are ignored.
 */
export function activeHref(pathname: string, groups: SectionGroup[]) {
  const [first, ...rest] = groups.flatMap((g) => g.links.map((l) => l.href))
  const path = (href?: string) => href?.split('?')[0]
  if (pathname === path(first)) return first
  return rest
    .filter(
      (href) =>
        path(href) !== path(first) &&
        (pathname === path(href) || pathname.startsWith(`${path(href)}/`)),
    )
    .sort((a, b) => b.length - a.length)[0]
}

/** Sidebar head: the product mark, back to the home page (the apps are in the top bar). */
function HomeLink() {
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          tooltip="Trang chủ"
          render={
            <Link
              href="/"
              aria-label="Turbo Dev: trang chủ"
              onClick={() => isMobile && setOpenMobile(false)}
            />
          }
        >
          <Wordmark />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function SectionSidebar({
  label,
  groups,
  active,
}: {
  label: string
  groups: SectionGroup[]
  active: string | undefined
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <HomeLink />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label={label}>
          {groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.links.map(({ href, label, icon: Icon }) => (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton
                        isActive={href === active}
                        tooltip={label}
                        render={
                          <Link
                            href={href}
                            aria-current={href === active ? 'page' : undefined}
                            onClick={() => isMobile && setOpenMobile(false)}
                          />
                        }
                      >
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}

/**
 * Layout of an app with sections (Studio, Lingo, Lingo Teach), in place of the app header: a
 * full-height sidebar (logo home, sections; collapses to icons on desktop, a sheet
 * on mobile) and a slim top bar (menu toggle, where you are, then `HeaderEnd`: apps, notifications, theme, account) above the page.
 */
export function SectionNav({
  label,
  groups,
  user,
  children,
}: {
  label: string
  groups: SectionGroup[]
  user: Me | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const app = appOf(pathname)
  const active = activeHref(pathname, groups)
  const section = groups
    .flatMap((g) => g.links)
    .find((link) => link.href === active)
  return (
    <SidebarProvider>
      <SectionSidebar label={label} groups={groups} active={active} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2
            border-b bg-background/95 px-4 backdrop-blur
            supports-backdrop-filter:bg-background/80"
        >
          <AppMenu user={user} />
          <SidebarTrigger
            className="-ml-1"
            aria-label={`Mở hoặc thu gọn menu ${label}`}
          />
          <Separator
            orientation="vertical"
            className="mr-1 h-4! self-center!"
          />
          <nav aria-label="Vị trí" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-sm">
              <li
                className={cn(
                  'text-muted-foreground',
                  section && 'hidden sm:list-item',
                )}
              >
                {app?.name ?? label}
              </li>
              {section && (
                <>
                  <li aria-hidden="true" className="hidden sm:list-item">
                    <ChevronRight className="size-3.5 text-muted-foreground" />
                  </li>
                  <li aria-current="page" className="truncate font-medium">
                    {section.label}
                  </li>
                </>
              )}
            </ol>
          </nav>
          <HeaderEnd user={user} />
        </header>
        {children}
      </div>
    </SidebarProvider>
  )
}
