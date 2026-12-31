'use client'

import { useEffect, useState } from 'react'

import { usePathname, useSearchParams } from 'next/navigation'

import {
  BookOpen,
  BookX,
  CalendarCheck,
  Dumbbell,
  FilePenLine,
  FileStack,
  History,
  Languages,
  LayoutDashboard,
  MessagesSquare,
  Repeat,
  Route,
} from 'pulsoicon-react'

import type { Me } from '@repo/types'

import { type SectionGroup, SectionNav } from '@/components/section-nav'
import {
  DEFAULT_EXAM,
  LAST_COURSE_COOKIE,
  dailyHref,
  lessonsHref,
} from '@/lib/lingo'
import type { ExamSummary } from '@/lib/queries/lingo'

/** The menu of a course; tests and the roadmap are for exams. */
function courseGroups({ code, kind, language }: ExamSummary): SectionGroup[] {
  const isExam = kind === 'EXAM'
  return [
    {
      label: 'Học',
      links: [
        {
          href: `/lingo?exam=${code}`,
          label: 'Tổng quan',
          icon: LayoutDashboard,
        },
        ...(isExam
          ? [{ href: '/lingo/roadmap', label: 'Lộ trình', icon: Route }]
          : [
              {
                href: dailyHref(code),
                label: 'Học hôm nay',
                icon: CalendarCheck,
              },
            ]),
        { href: lessonsHref(code), label: 'Bài học', icon: BookOpen },
        {
          href: `/lingo?lang=${language}`,
          label: 'Đổi khoá học',
          icon: Languages,
        },
      ],
    },
    {
      label: isExam ? 'Luyện thi' : 'Thực hành',
      links: [
        ...(isExam
          ? [
              {
                href: `/lingo/${code}/tests`,
                label: 'Đề thi',
                icon: FileStack,
              },
            ]
          : []),
        { href: `/lingo/${code}`, label: 'Luyện tập', icon: Dumbbell },
        { href: `/lingo/${code}/mistakes`, label: 'Sổ câu sai', icon: BookX },
        { href: '/lingo/history', label: 'Lịch sử', icon: History },
      ],
    },
    {
      label: 'Ôn tập',
      links: [
        {
          href: `/lingo/review?exam=${code}`,
          label: 'Ôn từ vựng',
          icon: Repeat,
        },
        { href: '/lingo/chat', label: 'Hỏi AI', icon: MessagesSquare },
      ],
    },
  ]
}

/** Before a course is chosen: nothing of a course to open yet. */
const PICKER_GROUPS: SectionGroup[] = [
  {
    label: 'Học',
    links: [{ href: '/lingo', label: 'Chọn ngôn ngữ', icon: Languages }],
  },
]

const TEACH_GROUP: SectionGroup = {
  label: 'Quản trị',
  links: [{ href: '/teach', label: 'Khu ra đề', icon: FilePenLine }],
}

/** Lingo sections as a sidebar around the page; admins also get the teacher site. */
export function LingoNav({
  user,
  exams,
  last,
  children,
}: {
  user: Me | null
  exams: ExamSummary[]
  /** The course opened last (cookie), for pages whose URL names none (history, chat) */
  last?: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const picking = pathname === '/lingo' && !searchParams.has('exam')
  const inUrl =
    searchParams.get('exam') ??
    /^\/lingo\/([A-Z_]+)(?:\/|$)/.exec(pathname)?.[1]
  const [current, setCurrent] = useState(inUrl ?? last)
  if (inUrl && inUrl !== current) setCurrent(inUrl)
  useEffect(() => {
    if (inUrl)
      document.cookie = `${LAST_COURSE_COOKIE}=${encodeURIComponent(inUrl)}; path=/lingo; max-age=31536000; samesite=lax`
  }, [inUrl])
  const open = (code?: string) =>
    exams.find((e) => e.available && e.code === code)
  const course = open(current) ?? open(DEFAULT_EXAM)
  const groups = picking || !course ? PICKER_GROUPS : courseGroups(course)
  return (
    <SectionNav
      label="Lingo"
      groups={user?.role === 'ADMIN' ? [...groups, TEACH_GROUP] : groups}
      user={user}
    >
      {children}
    </SectionNav>
  )
}
