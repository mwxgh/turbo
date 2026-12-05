import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import { PlannerDashboardService } from './dashboard.service'

/** The planner overview of the signed-in user. */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/dashboard')
export class PlannerDashboardController {
  constructor(private readonly dashboard: PlannerDashboardService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.dashboard(user.id)
  }
}
