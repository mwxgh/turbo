import { Module } from '@nestjs/common'

import { LingoAgendaSource } from '../lingo/lingo.agenda'
import { LingoModule } from '../lingo/lingo.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { StudioAgendaSource } from '../studio/studio.agenda'
import { StudioModule } from '../studio/studio.module'
import { AGENDA_SOURCES, type AgendaSource } from './agenda'
import { AgendaController } from './agenda.controller'
import { AgendaService } from './agenda.service'
import { PlannerDashboardController } from './dashboard.controller'
import { PlannerDashboardService } from './dashboard.service'
import { HabitsController } from './habits.controller'
import { HabitsService } from './habits.service'
import { JournalController } from './journal.controller'
import { JournalService } from './journal.service'
import { NotesController } from './notes.controller'
import { NotesService } from './notes.service'
import { PlannerActivityController } from './planner-activity.controller'
import { PlannerAgendaSource } from './planner.agenda'
import { PlannerController } from './planner.controller'
import { PlannerService } from './planner.service'
import { RemindersService } from './reminders.service'

/**
 * Planner: tasks (calendar, kanban), habits, journal and notes of the signed-in user, and the hub
 * of the day: every app's AgendaSource, the launcher's agenda and the daily reminders (ADR 0039).
 */
@Module({
  imports: [NotificationsModule, LingoModule, StudioModule],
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
    PlannerAgendaSource,
    AgendaService,
    RemindersService,
    {
      // Add an app to the planner's day here (ADR 0039)
      provide: AGENDA_SOURCES,
      inject: [PlannerAgendaSource, LingoAgendaSource, StudioAgendaSource],
      useFactory: (...sources: AgendaSource[]): AgendaSource[] => sources,
    },
  ],
})
export class PlannerModule {}
