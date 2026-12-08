import { Module } from '@nestjs/common'
import { ScheduleModule } from '@nestjs/schedule'

import { AgendaModule } from '@repo/agenda'

import { JobRunner } from './job-runner.service'
import { PlannerRemindersJob } from './jobs/planner-reminders.job'
import { ScheduleReporter } from './schedule-reporter.service'

/**
 * Every cron job of every app (ADR 0040). Add one:
 * 1. `jobs/<app>-<what>.job.ts`: an `@Injectable()` with `readonly runner: JobRunner` and one
 *    `@ScheduledJob('<app>.<what>', '<cron>')` method per job (Vietnam time by default); the
 *    business logic stays in a package (`@repo/agenda`, …), the job only decides when.
 * 2. List it in `providers` below, and the module its logic needs in `imports`.
 */
@Module({
  imports: [ScheduleModule.forRoot(), AgendaModule],
  providers: [JobRunner, ScheduleReporter, PlannerRemindersJob],
})
export class AppScheduleModule {}
