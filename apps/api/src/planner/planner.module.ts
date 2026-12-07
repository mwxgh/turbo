import { Module } from '@nestjs/common'

import { PlannerDashboardController } from './dashboard.controller'
import { PlannerDashboardService } from './dashboard.service'
import { HabitsController } from './habits.controller'
import { HabitsService } from './habits.service'
import { JournalController } from './journal.controller'
import { JournalService } from './journal.service'
import { NotesController } from './notes.controller'
import { NotesService } from './notes.service'
import { PlannerActivityController } from './planner-activity.controller'
import { PlannerController } from './planner.controller'
import { PlannerService } from './planner.service'

/** Planner: tasks (calendar, kanban), habits, journal and notes of the signed-in user. */
@Module({
  controllers: [
    PlannerDashboardController,
    PlannerController,
    PlannerActivityController,
    HabitsController,
    JournalController,
    NotesController,
  ],
  providers: [
    PlannerDashboardService,
    PlannerService,
    HabitsService,
    JournalService,
    NotesService,
  ],
})
export class PlannerModule {}
