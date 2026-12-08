import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'

import { NotificationKind } from '@repo/db'
import { DEFAULT_TIME_ZONE, toDateKey } from '@repo/utils'

import { NotificationsService } from '../notifications/notifications.service'
import type { AgendaItem } from './agenda'
import { AgendaService } from './agenda.service'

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
 * The daily nudges, Vietnam time, read from every app's AgendaSource (ADR 0039): at 07:30 one
 * digest of the day, at 19:00 one nudge for what is still open. Dedupe keys hold the day, so a
 * second instance or a re-run sends nothing new.
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name)

  constructor(
    private readonly agenda: AgendaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('30 7 * * *', { timeZone: DEFAULT_TIME_ZONE })
  async morning() {
    await this.run('morning')
  }

  @Cron('0 19 * * *', { timeZone: DEFAULT_TIME_ZONE })
  async evening() {
    await this.run('evening')
  }

  private async run(moment: Moment) {
    const sent = await this.send(moment).catch((error: unknown) => {
      this.logger.error(error)
      return null
    })
    if (sent !== null) this.logger.log(`${moment} reminders: ${sent}`)
  }

  /** One notification per user with something still open; how many were sent. */
  async send(moment: Moment, now = new Date()) {
    const day = toDateKey(now)
    let sent = 0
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
        this.logger.warn(`Reminder for ${userId} failed: ${String(error)}`)
      }
    }
    return sent
  }
}
