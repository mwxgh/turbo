import { StringField } from '@repo/nest-common'

/** POST /api/notifications/announcements: an admin's message to every user. */
export class AnnouncementDto {
  @StringField({ maxLength: 200, example: 'Bảo trì tối nay' })
  title: string

  @StringField({ maxLength: 1000, optional: true })
  body?: string

  /** App path to open, e.g. `/lingo/roadmap` */
  @StringField({ maxLength: 500, optional: true, pattern: /^\/(?!\/)/ })
  href?: string
}
