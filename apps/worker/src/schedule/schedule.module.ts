import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'

import { AgendaModule } from '@repo/agenda'

import { JobRunner } from './job-runner.service'
import { PlannerRemindersJob } from './jobs/planner-reminders.job'

/**
 * Every cron job of every app (ADR 0040). Add one:
 * 1. `jobs/<app>-<what>.job.ts`: an `@Injectable()` with `@Cron(expr, VIETNAM_TIME)` methods that
 *    call `this.runner.run('<app>.<what>', () => …)`; the business logic stays in a package
 *    (`@repo/agenda`, …), the job only decides when.
 * 2. List it in `providers` below, and the module its logic needs in `imports`.
 */
@Module({
  imports: [ScheduleModule.forRoot(), AgendaModule],
  providers: [JobRunner, PlannerRemindersJob],
})
export class AppScheduleModule {}
