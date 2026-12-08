import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { AgendaService } from '@repo/agenda'
import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

/** Today across the apps, for the launcher (ADR 0039). */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/agenda')
export class AgendaController {
  constructor(private readonly agenda: AgendaService) {}

  @Get()
  today(@CurrentUser() user: AuthUser) {
    return this.agenda.today(user.id)
  }
}
