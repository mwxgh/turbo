import { Module } from '@nestjs/common'

import { QUEUES } from '@repo/agenda/jobs'
import { QueueModule } from '@repo/infra/queue'

import { NotificationsProcessor } from './processors/notifications.processor'

/**
 * Every queue consumer of every app (ADR 0040). Add one:
 * 1. The job and its payload in `@repo/agenda/jobs` (`JobPayloads`, `JOB_QUEUES`, a new queue in
 *    `QUEUES` if needed); the api adds it with `JobsService.add(name, data)`.
 * 2. `processors/<queue>.processor.ts`: `@Processor(QUEUES.<queue>)` extending `JobProcessor`, one
 *    handler per job name; the business logic stays in a package, the processor only routes.
 * 3. List it in `providers` below, and the module its logic needs in `imports`.
 */
@Module({
  imports: [QueueModule.register(...Object.values(QUEUES))],
  providers: [NotificationsProcessor],
})
export class AppQueueModule {}
