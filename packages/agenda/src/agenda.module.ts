import { Module } from '@nestjs/common'

import { AGENDA_SOURCES, type AgendaSource } from './agenda.js'
import { AgendaService } from './agenda.service.js'
import { LingoAgendaSource } from './sources/lingo.agenda.js'
import { PlannerAgendaSource } from './sources/planner.agenda.js'
import { StudioAgendaSource } from './sources/studio.agenda.js'

/**
 * The day of every app (ADR 0039, ADR 0040): `AgendaService` over each app's AgendaSource. Needs
 * the global `PrismaService` (`PrismaModule.forRoot`). Used by the api (`GET /planner/agenda`) and
 * the worker (daily reminders).
 */
@Module({
  providers: [
    PlannerAgendaSource,
    LingoAgendaSource,
    StudioAgendaSource,
    AgendaService,
    {
      // Add an app to the planner's day here: Planner first, then the others
      provide: AGENDA_SOURCES,
      inject: [PlannerAgendaSource, LingoAgendaSource, StudioAgendaSource],
      useFactory: (...sources: AgendaSource[]): AgendaSource[] => sources,
    },
  ],
  exports: [AgendaService],
})
export class AgendaModule {}
