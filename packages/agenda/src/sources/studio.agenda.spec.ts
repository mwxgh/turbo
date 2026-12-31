import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { StudioAgendaSource } from './studio.agenda.js'

describe('StudioAgendaSource', () => {
  let source: StudioAgendaSource
  const prisma = { studioProgress: { findMany: vi.fn(), count: vi.fn() } }
  // 10:00 on 2026-12-04 in Vietnam
  const now = new Date('2026-12-04T03:00:00Z')
  const row = (at: string, done: boolean, slug = 'closures') => ({
    updatedAt: new Date(at),
    completedAt: done ? new Date(at) : null,
    lesson: { slug, title: `Bài ${slug}`, track: { slug: 'js' } },
  })

  beforeEach(async () => {
    vi.clearAllMocks()
    prisma.studioProgress.count.mockResolvedValue(0)
    const moduleRef = await Test.createTestingModule({
      providers: [
        StudioAgendaSource,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile()
    source = moduleRef.get(StudioAgendaSource)
  })

  it('points a recent learner at the lesson left half done', async () => {
    prisma.studioProgress.findMany.mockResolvedValue([
      row('2026-12-02T03:00:00Z', false, 'closures'),
      row('2026-12-01T03:00:00Z', true, 'scope'),
    ])
    expect(await source.today('u1', now)).toEqual([
      {
        app: 'studio',
        key: 'studio:lesson',
        title: 'Học tiếp: Bài closures',
        short: '1 bài học',
        href: '/studio/tracks/js/closures',
        done: false,
      },
    ])
  })

  it('is done once something was studied today, and silent for who stopped', async () => {
    prisma.studioProgress.findMany.mockResolvedValueOnce([
      row('2026-12-04T02:00:00Z', true),
    ])
    expect(await source.today('u1', now)).toMatchObject([
      { title: 'Đã học Studio hôm nay', done: true },
    ])
    prisma.studioProgress.findMany.mockResolvedValueOnce([])
    expect(await source.today('u1', now)).toEqual([])
  })

  it('adds the lessons due for review', async () => {
    prisma.studioProgress.findMany.mockResolvedValue([
      row('2026-12-04T02:00:00Z', true),
    ])
    prisma.studioProgress.count.mockResolvedValue(3)
    expect(await source.today('u1', now)).toContainEqual({
      app: 'studio',
      key: 'studio:review',
      title: 'Ôn tập Studio: 3 bài',
      short: '3 bài ôn',
      href: '/studio/review',
      done: false,
    })
  })
})
