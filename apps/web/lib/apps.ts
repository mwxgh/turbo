import type { PulsoIcon } from 'pulsoicon-react'

import {
  CalendarCheck,
  FilePenLine,
  Languages,
  LayoutTemplate,
  ShieldCheck,
} from '@/components/icons'

/** One app of the launcher (`/`): its card, the header label and the page title. */
export interface AppEntry {
  id: string
  name: string
  /** One sentence: what you do there. */
  description: string
  icon: PulsoIcon
  /** Icon tile colours (light / dark), one hue per app so cards are told apart at a glance. */
  tone: string
  /** `ready`: opens `href`. `soon`: shown, not clickable, with the reason. */
  status: 'ready' | 'soon'
  href: `/${string}`
  /** Shown on the launcher to admins only */
  adminOnly?: boolean
  /** Opened from the account menu (avatar), not listed with the apps */
  accountMenu?: boolean
  /** Its layout is a `SectionNav` (sidebar + top bar), so the app header stays away (ADR 0036) */
  sections?: boolean
}

/** Launcher order. Add an app here and give it a page under `app/(app)/<href>`. */
export const APPS: AppEntry[] = [
  {
    id: 'studio',
    name: 'Studio',
    description:
      'Learn programming: roadmaps, languages, frameworks, design patterns; and generate a project',
    icon: LayoutTemplate,
    tone: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    status: 'ready',
    href: '/studio',
    sections: true,
  },
  {
    id: 'planner',
    name: 'Planner',
    description:
      'Plan your days: calendar and kanban tasks, daily habits, a journal and notes',
    icon: CalendarCheck,
    tone: 'bg-indigo-500/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300',
    status: 'ready',
    href: '/planner',
    sections: true,
  },
  {
    id: 'lingo',
    name: 'Lingo',
    description:
      'Learn languages and prepare for exams: TOEIC practice, vocabulary with spaced repetition',
    icon: Languages,
    tone: 'bg-rose-500/10 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    status: 'ready',
    href: '/lingo',
    sections: true,
  },
  {
    id: 'teach',
    name: 'Lingo Teach',
    description:
      'Write, generate with AI, review and publish Lingo tests for learners',
    icon: FilePenLine,
    tone: 'bg-rose-500/10 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    status: 'ready',
    href: '/teach',
    sections: true,
    adminOnly: true,
  },
  {
    id: 'admin',
    name: 'Admin',
    description:
      'Run the platform: accounts, background queues, scheduled jobs, services and announcements',
    icon: ShieldCheck,
    tone: 'bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300',
    status: 'ready',
    href: '/admin',
    sections: true,
    adminOnly: true,
    accountMenu: true,
  },
]

/** Apps listed on the launcher (and, for a signed-out visitor, on the sign-in page). */
export const launcherApps = (isAdmin: boolean) =>
  APPS.filter((app) => !app.accountMenu && (!app.adminOnly || isAdmin))

/** The app a path belongs to (`/lingo`, `/planner/tasks?view=week` …), for the header. */
export const appOf = (pathname: string) =>
  APPS.find(
    (app) => pathname === app.href || pathname.startsWith(`${app.href}/`),
  )

export function appById(id: string): AppEntry {
  const app = APPS.find((entry) => entry.id === id)
  if (!app) throw new Error(`Unknown app "${id}"`)
  return app
}
