import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { Roles } from '@repo/nest-common/auth/nest'

import { AdminSystemService } from './admin-system.service'

/** The admin area's overview and system page (ADR 0041). Admins only. */
@UseGuards(ThrottlerGuard)
@Roles('ADMIN')
@ApiTags('admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly system: AdminSystemService) {}

  @Get('dashboard')
  dashboard() {
    return this.system.dashboard()
  }

  /** Services alive (heartbeats), cron jobs with their last run, this api's checks. */
  @Get('system')
  status() {
    return this.system.system()
  }
}
