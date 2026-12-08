import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { ApiListQuery, ListQueryDto } from '@repo/nest-common'
import { type AuthUser, CurrentUser, Roles } from '@repo/nest-common/auth/nest'

import { adminUserListSpec } from './admin-users.list-spec'
import { AdminUsersService } from './admin-users.service'
import { UpdateUserRoleDto } from './dto/update-user-role.dto'

/** Accounts: list, role, lock / unlock, sign out everywhere. Admins only. */
@UseGuards(ThrottlerGuard)
@Roles('ADMIN')
@ApiTags('admin')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  @ApiListQuery(adminUserListSpec)
  list(@Query() query: ListQueryDto) {
    return this.users.list(query)
  }

  @Patch(':id/role')
  @HttpCode(204)
  setRole(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { role }: UpdateUserRoleDto,
  ) {
    return this.users.setRole(actor.id, id, role)
  }

  @Post(':id/disable')
  @HttpCode(200)
  disable(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.disable(actor.id, id)
  }

  @Post(':id/enable')
  @HttpCode(204)
  enable(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.enable(id)
  }

  @Post(':id/sessions/revoke')
  @HttpCode(200)
  revokeSessions(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.revokeSessions(id)
  }
}
