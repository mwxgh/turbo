import { Module } from '@nestjs/common'

import { NotificationsModule } from '../notifications/notifications.module'
import { AdminLearnController } from './admin-learn.controller'
import { AdminLearnService } from './admin-learn.service'
import { LearnController } from './learn.controller'
import { LearnService } from './learn.service'
import { StudioAgendaSource } from './studio.agenda'
import { StudioController } from './studio.controller'
import { StudioService } from './studio.service'

/** Studio: learn programming (docs/product/studio.md) and generate a project (ADR 0018). */
@Module({
  imports: [NotificationsModule],
  controllers: [StudioController, LearnController, AdminLearnController],
  providers: [
    StudioService,
    LearnService,
    AdminLearnService,
    StudioAgendaSource,
  ],
  exports: [StudioAgendaSource],
})
export class StudioModule {}
