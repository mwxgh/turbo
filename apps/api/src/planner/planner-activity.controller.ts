import {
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
import { ApiOkResponse, ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import {
  ApiListQuery,
  ApiPaginatedResponse,
  ListQueryDto,
} from '@repo/nest-common'
import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import { PlannerActivityDto } from './dto/planner-task.dto'
import { activityListSpec } from './planner.list-spec'
import { PlannerService } from './planner.service'

/** The signed-in user's own change log of the planner, with undo. */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/activity')
export class PlannerActivityController {
  constructor(private readonly planner: PlannerService) {}

  @Get()
  @ApiListQuery(activityListSpec)
  @ApiPaginatedResponse(PlannerActivityDto)
  list(@CurrentUser() user: AuthUser, @Query() query: ListQueryDto) {
    return this.planner.activity(user.id, query)
  }

  @Post(':id/undo')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: PlannerActivityDto })
  undo(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.planner.undo(user.id, id)
  }
}
