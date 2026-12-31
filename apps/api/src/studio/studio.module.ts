import { Module } from '@nestjs/common'

import { AdminLearnController } from './admin-learn.controller'
import { AdminLearnService } from './admin-learn.service'
import { LearnController } from './learn.controller'
import { LearnService } from './learn.service'

/** Studio: learn programming (docs/product/studio.md). */
@Module({
  controllers: [LearnController, AdminLearnController],
  providers: [LearnService, AdminLearnService],
})
export class StudioModule {}
