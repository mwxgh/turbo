import { Cron } from '@nestjs/schedule'

import { DEFAULT_TIME_ZONE } from '@repo/utils'

import type { JobRunner } from './job-runner.service'

type JobMethod = () => Promise<string | void>

/**
 * A cron job (ADR 0040): `@Cron(cron, { name, timeZone })` around `this.runner.run(name, method)`,
 * so the job runs once per firing across instances, is logged, never throws, and shows up in the
 * admin under its name. The class keeps the runner as `readonly runner: JobRunner`.
 *
 *   @ScheduledJob('planner.reminders.morning', '30 7 * * *')
 *   async morning() { return `${await this.send('morning')} sent` }
 */
export function ScheduledJob(
  name: string,
  cron: string,
  timeZone: string = DEFAULT_TIME_ZONE,
) {
  return <M extends JobMethod>(
    target: { readonly runner: JobRunner },
    key: string | symbol,
    descriptor: TypedPropertyDescriptor<M>,
  ) => {
    const job = descriptor.value!
    descriptor.value = async function (this: { readonly runner: JobRunner }) {
      await this.runner.run(name, () => job.call(this))
    } as unknown as M
    // Cron's metadata goes on the wrapped function, the one Nest calls
    Cron(cron, { name, timeZone })(target, key, descriptor)
  }
}
