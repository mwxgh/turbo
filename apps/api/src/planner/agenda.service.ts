import { Inject, Injectable } from '@nestjs/common'

import { AGENDA_SOURCES, type AgendaSource } from './agenda'

/** The day of every app, gathered from their AgendaSources (ADR 0039). */
@Injectable()
export class AgendaService {
  constructor(
    @Inject(AGENDA_SOURCES) private readonly sources: AgendaSource[],
  ) {}

  /** Planner first, then the other apps in module order. */
  async today(userId: string, now = new Date()) {
    const lists = await Promise.all(
      this.sources.map((source) => source.today(userId, now)),
    )
    return lists.flat()
  }

  /** Everyone some app has something for today. */
  async users(now = new Date()) {
    const lists = await Promise.all(
      this.sources.map((source) => source.users(now)),
    )
    return [...new Set(lists.flat())]
  }
}
