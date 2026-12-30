import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { DailyService } from './daily.service'
import { DashboardService } from './dashboard.service'
import { LessonsService } from './lessons.service'
import { LingoService } from './lingo.service'
import { RoadmapService } from './roadmap.service'

const USER = '11111111-1111-4111-8111-111111111111'

describe('DashboardService', () => {
  let service: DashboardService
  const lingo = { dashboard: vi.fn() }
  const roadmaps = { roadmap: vi.fn() }
  const lessons = { list: vi.fn() }
  const daily = { plan: vi.fn() }

  beforeEach(async () => {
    vi.clearAllMocks()
    const moduleRef = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: LingoService, useValue: lingo },
        { provide: RoadmapService, useValue: roadmaps },
        { provide: LessonsService, useValue: lessons },
        { provide: DailyService, useValue: daily },
      ],
    }).compile()
    service = moduleRef.get(DashboardService)
  })

  it('adds the current stage, plan week and course progress to the stats', async () => {
    lingo.dashboard.mockResolvedValue({ streak: 2 })
    roadmaps.roadmap.mockResolvedValue({
      target: 650,
      estimate: 480,
      stages: [
        { title: 'Nền', goal: 'g1', status: 'done', tasks: [] },
        {
          title: 'Tăng tốc',
          goal: 'g2',
          status: 'current',
          tasks: [{ progress: 1 }, { progress: 0.5 }],
        },
      ],
      plan: {
        currentWeek: 3,
        weeks: [
          { week: 2, title: 'W2' },
          { week: 3, title: 'W3' },
        ],
      },
    })
    const lesson = (id: string, skillTag?: string, done?: boolean) => ({
      id,
      title: id.toUpperCase(),
      practice: { part: 'P1', skillTag },
      progress: done === undefined ? null : { done },
    })
    lessons.list.mockResolvedValue({
      modules: [
        { lessons: [lesson('a', 'tag', true), lesson('intro')] },
        { lessons: [lesson('b', 'tag', false), lesson('c', 'tag')] },
      ],
    })

    const dashboard = await service.dashboard(USER, 'TOEIC_LR')

    expect(lingo.dashboard).toHaveBeenCalledWith(USER, 'TOEIC_LR')
    expect(dashboard).toEqual({
      streak: 2,
      daily: null,
      roadmap: {
        target: 650,
        estimate: 480,
        stage: { title: 'Tăng tốc', goal: 'g2', progress: 0.75 },
        week: { week: 3, title: 'W3' },
      },
      // "intro" has no practice skill, so no progress to count
      lessons: { done: 1, total: 3, next: { id: 'b', title: 'B' } },
    })
  })

  it('has no roadmap for a course that is not an exam', async () => {
    lingo.dashboard.mockResolvedValue({})
    lessons.list.mockResolvedValue({ modules: [] })

    daily.plan.mockResolvedValue({
      steps: [
        { id: 'WORDS', done: true },
        { id: 'FIX', done: false },
      ],
    })

    const dashboard = await service.dashboard(USER, 'EN_BASIC')

    expect(dashboard.roadmap).toBeNull()
    expect(dashboard.daily).toEqual({ done: 1, total: 2 })
    expect(roadmaps.roadmap).not.toHaveBeenCalled()
  })

  it('has no stage or week before the roadmap starts', async () => {
    lingo.dashboard.mockResolvedValue({})
    roadmaps.roadmap.mockResolvedValue({
      target: 650,
      estimate: null,
      stages: [],
      plan: { currentWeek: null, weeks: [] },
    })
    lessons.list.mockResolvedValue({ modules: [] })

    const { roadmap, lessons: course } = await service.dashboard(
      USER,
      'TOEIC_LR',
    )

    expect(roadmap).toMatchObject({ stage: null, week: null })
    expect(course).toEqual({ done: 0, total: 0, next: null })
  })
})
