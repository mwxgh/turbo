import { Module } from '@nestjs/common'

import { NotificationsController } from './notifications.controller'

/**
 * The bell: a user's own notifications (ADR 0038). `NotificationsService` itself is global, from
 * `NotificationsCoreModule` in `@repo/agenda/notifications` (shared with the worker, ADR 0040).
 */
@Module({
  controllers: [NotificationsController],
})
export class NotificationsModule {}
