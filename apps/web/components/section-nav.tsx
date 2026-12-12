'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  ChevronRight,
  ChevronsUpDown,
  LayoutGrid,
  type PulsoIcon,
} from 'pulsoicon-react'

import type { Me, User } from '@repo/types'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@repo/ui/components/dropdown-menu'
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

import { HeaderEnd } from '@/components/app-nav'
import { type AppEntry, appOf, launcherApps } from '@/lib/apps'

export interface SectionGroup {
  label: string
  links: { href: string; label: string; icon: PulsoIcon }[]
}

/**
 * The link to mark: the longest href the path is or lies below; the first link
 * (the overview) only on itself.
 */
export function activeHref(pathname: string, groups: SectionGroup[]) {
  const [first, ...rest] = groups.flatMap((g) => g.links.map((l) => l.href))
  if (pathname === first) return first
  return rest
    .filter((href) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0]
}

function AppTile({ app, className }: { app: AppEntry; className?: string }) {
  const Icon = app.icon
  return (
    <span
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg',
        app.tone,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-4" />
    </span>
  )
}

/** Sidebar head: the current app; opens a switch to the other apps and the launcher. */
function AppSwitcher({ app, user }: { app: AppEntry; user: User | null }) {
  const { isMobile } = useSidebar()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                aria-label={`${app.name}: đổi ứng dụng`}
              />
            }
          >
            <AppTile app={app} />
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate font-semibold">{app.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {app.description}
              </span>
            </span>
            <ChevronsUpDown aria-hidden="true" className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? 'bottom' : 'right'}
            align="start"
            className="min-w-60"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>Ứng dụng</DropdownMenuLabel>
              {launcherApps(user?.role === 'ADMIN').map((entry) => (
                <DropdownMenuItem
                  key={entry.id}
                  render={<Link href={entry.href} />}
                >
                  <AppTile app={entry} className="size-6 rounded-md" />
                  {entry.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/" />}>
              <LayoutGrid aria-hidden="true" />
              Tất cả ứng dụng
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

function SectionSidebar({
  label,
  groups,
  active,
  app,
  user,
}: {
  label: string
  groups: SectionGroup[]
  active: string | undefined
  app: AppEntry | undefined
  user: Me | null
}) {
  const { isMobile, setOpenMobile } = useSidebar()
  return (
    <Sidebar collapsible="icon">
      {app && (
        <SidebarHeader>
          <AppSwitcher app={app} user={user} />
        </SidebarHeader>
      )}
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
 * full-height sidebar (app switch, sections; collapses to icons on desktop, a sheet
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
      <SectionSidebar
        label={label}
        groups={groups}
        active={active}
        app={app}
        user={user}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2
            border-b bg-background/95 px-4 backdrop-blur
            supports-backdrop-filter:bg-background/80"
        >
          <SidebarTrigger
            className="-ml-1"
            aria-label={`Mở hoặc thu gọn menu ${label}`}
          />
          <Separator orientation="vertical" className="mr-1 h-4!" />
          <nav aria-label="Vị trí" className="min-w-0">
            <ol className="flex items-center gap-1.5 text-sm">
              <li className="text-muted-foreground">{app?.name ?? label}</li>
              {section && (
                <>
                  <li aria-hidden="true">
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
