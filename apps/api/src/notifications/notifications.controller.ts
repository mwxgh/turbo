import { randomUUID } from 'node:crypto'

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import {
  NotificationsService,
  notificationListSpec,
} from '@repo/agenda/notifications'
import { NotificationKind } from '@repo/db'
import { ApiListQuery, ListQueryDto } from '@repo/nest-common'
import { type AuthUser, CurrentUser, Roles } from '@repo/nest-common/auth/nest'

import { AnnouncementDto } from './dto/announcement.dto'

/** The signed-in user's notifications (the bell), and admin announcements. */
@UseGuards(ThrottlerGuard)
@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiListQuery(notificationListSpec)
  list(@CurrentUser() user: AuthUser, @Query() query: ListQueryDto) {
    return this.notifications.list(user.id, query)
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user.id)
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.id)
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.markRead(user.id, id)
  }

  /** Sends the message to every user; returns how many got it */
  @Post('announcements')
  @Roles('ADMIN')
  /** Queued: the worker sends it to every user (`notifications.broadcast`). */
  announce(@Body() body: AnnouncementDto) {
    return this.notifications.broadcast({
      ...body,
      kind: NotificationKind.ANNOUNCEMENT,
      // One key per announcement: a retried job does not send it twice
      dedupeKey: `announcement:${randomUUID()}`,
    })
  }
}
