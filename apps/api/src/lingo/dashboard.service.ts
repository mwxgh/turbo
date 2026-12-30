import { Injectable } from '@nestjs/common'

import { LessonsService } from './lessons.service'
import { LingoService } from './lingo.service'
import { RoadmapService } from './roadmap.service'
import { getExam } from './specs'

const mean = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0

/**
 * The learner's Lingo dashboard for one exam: the stats of `LingoService.dashboard` plus where
 * they stand on the roadmap (estimate, current stage, plan week; exams only) and in the course.
 */
@Injectable()
export class DashboardService {
  constructor(
    private readonly lingo: LingoService,
    private readonly roadmaps: RoadmapService,
    private readonly lessons: LessonsService,
  ) {}

  async dashboard(userId: string, code: string) {
    const [stats, roadmap, course] = await Promise.all([
      this.lingo.dashboard(userId, code),
      getExam(code).kind === 'EXAM'
        ? this.roadmaps.roadmap(userId, code)
        : null,
      this.lessons.list(userId, code),
    ])
    const stage = roadmap?.stages.find((s) => s.status === 'current')
    const week = roadmap?.plan.weeks.find(
      (w) => w.week === roadmap.plan.currentWeek,
    )
    // Only a lesson with a practice skill has progress to follow
    const lessons = course.modules
      .flatMap((m) => m.lessons)
      .filter((l) => l.practice?.skillTag)
    const next = lessons.find((l) => !l.progress?.done)
    return {
      ...stats,
      roadmap: roadmap && {
        target: roadmap.target,
        estimate: roadmap.estimate,
        stage: stage
          ? {
              title: stage.title,
              goal: stage.goal,
              progress: mean(stage.tasks.map((t) => t.progress)),
            }
          : null,
        week: week ? { week: week.week, title: week.title } : null,
      },
      lessons: {
        done: lessons.filter((l) => l.progress?.done).length,
        total: lessons.length,
        next: next ? { id: next.id, title: next.title } : null,
      },
    }
  }
}
