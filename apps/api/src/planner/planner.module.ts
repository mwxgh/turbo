import { Module } from '@nestjs/common'

import { AgendaModule } from '@repo/agenda'

import { AgendaController } from './agenda.controller'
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

/**
 * Planner: tasks (calendar, kanban), habits, journal and notes of the signed-in user, and the hub
 * of the day: the launcher's agenda from every app's AgendaSource (`@repo/agenda`, ADR 0039). The
 * daily reminders run in the worker (ADR 0040).
 */
@Module({
  imports: [AgendaModule],
  controllers: [
    AgendaController,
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
