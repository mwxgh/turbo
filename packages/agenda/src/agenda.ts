/** Which app an agenda item comes from (the web picks its icon by this). */
export type AgendaApp = 'planner' | 'lingo' | 'studio'

/** One thing to do today in one app; the app it comes from decides when it is done (ADR 0039). */
export interface AgendaItem {
  app: AgendaApp
  /** Stable per app and kind ("lingo:review"), the React key */
  key: string
  /** A line for the list: "32 thẻ từ vựng cần ôn" */
  title: string
  /** A few words for the morning digest: "32 thẻ" */
  short: string
  href: string
  done: boolean
  progress?: { done: number; total: number }
}

/** What one app has to say about a user's day. Each app exports one; Planner reads them all. */
export interface AgendaSource {
  /** Users who may have something today: the reminders ask only them. */
  users(now: Date): Promise<string[]>
  /** What the user has to do today in this app, done or not. */
  today(userId: string, now: Date): Promise<AgendaItem[]>
}

export const AGENDA_SOURCES = Symbol('AGENDA_SOURCES')
