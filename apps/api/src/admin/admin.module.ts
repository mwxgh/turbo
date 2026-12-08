import { Module } from '@nestjs/common'

import { AdminQueuesController } from './admin-queues.controller'
import { AdminQueuesService } from './admin-queues.service'
import { AdminSystemService } from './admin-system.service'
import { AdminUsersController } from './admin-users.controller'
import { AdminUsersService } from './admin-users.service'
import { AdminController } from './admin.controller'

/**
 * The admin area across apps (ADR 0041): overview, accounts, queues, cron jobs and services.
 * Content of one app stays in that app's own admin routes (`lingo/admin`, `studio/admin`).
 */
@Module({
  controllers: [AdminController, AdminUsersController, AdminQueuesController],
  providers: [AdminSystemService, AdminUsersService, AdminQueuesService],
})
export class AdminModule {}
