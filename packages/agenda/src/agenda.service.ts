import { Inject, Injectable, Logger } from '@nestjs/common'

import { AGENDA_SOURCES, type AgendaSource } from './agenda.js'

/** The lists that came back; a failing source is logged and left out. */
function settled<T>(
  results: PromiseSettledResult<T[]>[],
  logger: Logger,
  what: string,
): T[] {
  return results.flatMap((result) => {
    if (result.status === 'fulfilled') return result.value
    logger.warn(`An agenda source failed (${what}): ${String(result.reason)}`)
    return []
  })
}

/** The day of every app, gathered from their AgendaSources (ADR 0039). */
@Injectable()
export class AgendaService {
  private readonly logger = new Logger(AgendaService.name)

  constructor(
    @Inject(AGENDA_SOURCES) private readonly sources: AgendaSource[],
  ) {}

  /** Planner first, then the other apps in module order. One app failing leaves only it out. */
  async today(userId: string, now = new Date()) {
    const results = await Promise.allSettled(
      this.sources.map((source) => source.today(userId, now)),
    )
    return settled(results, this.logger, 'today')
  }

  /** Everyone some app has something for today; throws when every app failed (not "nobody"). */
  async users(now = new Date()) {
    const results = await Promise.allSettled(
      this.sources.map((source) => source.users(now)),
    )
    const failures = results.filter((r) => r.status === 'rejected')
    if (failures.length && failures.length === results.length)
      throw new Error(
        `Every agenda source failed (users): ${String(failures[0]!.reason)}`,
      )
    return [...new Set(settled(results, this.logger, 'users'))]
  }
}
