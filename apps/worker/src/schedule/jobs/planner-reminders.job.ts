import { Injectable, Logger } from '@nestjs/common'

import { type AgendaItem, AgendaService } from '@repo/agenda'
import { NotificationsService } from '@repo/agenda/notifications'
import { NotificationKind } from '@repo/db'
import { toDateKey } from '@repo/utils'

import { JobRunner } from '../job-runner.service'
import { ScheduledJob } from '../scheduled-job.decorator'

type Moment = 'morning' | 'evening'

const MESSAGES: Record<
  Moment,
  (open: AgendaItem[]) => { title: string; body: string }
> = {
  morning: (open) => ({
    title: `Hôm nay: ${open.map((item) => item.short).join(' · ')}`,
    body: open.map((item) => item.title).join(', '),
  }),
  evening: (open) => ({
    title: `Còn dở hôm nay: ${open.map((item) => item.short).join(' · ')}`,
    body: `${open.map((item) => item.title).join(', ')}. Vẫn kịp trước nửa đêm.`,
  }),
}

/**
 * Planner's daily nudges, Vietnam time, read from every app's AgendaSource (ADR 0039): at 07:30
 * one digest of the day, at 19:00 one nudge for what is still open. Dedupe keys hold the day
 * (unchanged since the api ran them), so a re-run sends nothing new.
 */
@Injectable()
export class PlannerRemindersJob {
  private readonly logger = new Logger(PlannerRemindersJob.name)

  constructor(
    private readonly agenda: AgendaService,
    private readonly notifications: NotificationsService,
    readonly runner: JobRunner,
  ) {}

  @ScheduledJob('planner.reminders.morning', '30 7 * * *')
  async morning() {
    return `${await this.send('morning')} sent`
  }

  @ScheduledJob('planner.reminders.evening', '0 19 * * *')
  async evening() {
    return `${await this.send('evening')} sent`
  }

  /**
   * One notification per user with something still open; how many were sent. Throws after the
   * loop when some users failed, so the run shows as failed in the admin.
   */
  async send(moment: Moment, now = new Date()) {
    const day = toDateKey(now)
    let sent = 0
    let failed = 0
    for (const userId of await this.agenda.users(now)) {
      try {
        const open = (await this.agenda.today(userId, now)).filter(
          (item) => !item.done,
        )
        if (!open.length) continue
        sent += (
          await this.notifications.notify([userId], {
            kind: NotificationKind.PLANNER_REMINDER,
            ...MESSAGES[moment](open),
            href: open.length === 1 ? open[0]!.href : '/planner',
            dedupeKey: `reminder:${moment}:${day}`,
          })
        ).length
      } catch (error) {
        // One user's failure does not stop the others
        failed++
        this.logger.warn(`Reminder for ${userId} failed: ${String(error)}`)
      }
    }
    if (failed) throw new Error(`${failed} failed, ${sent} sent`)
    return sent
  }
}
