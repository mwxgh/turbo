import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import {
  CreatePlannerHabitDto,
  PlannerHabitCheckParams,
  UpdatePlannerHabitDto,
} from './dto/planner-habit.dto'
import { HabitsService } from './habits.service'

/** The signed-in user's habits and their done days. */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/habits')
export class HabitsController {
  constructor(private readonly habits: HabitsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.habits.list(user.id)
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreatePlannerHabitDto) {
    return this.habits.create(user.id, body)
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdatePlannerHabitDto,
  ) {
    return this.habits.update(user.id, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.habits.remove(user.id, id)
  }

  @Put(':id/checks/:date')
  @HttpCode(HttpStatus.NO_CONTENT)
  check(
    @CurrentUser() user: AuthUser,
    @Param() { id, date }: PlannerHabitCheckParams,
  ) {
    return this.habits.check(user.id, id, date)
  }

  @Delete(':id/checks/:date')
  @HttpCode(HttpStatus.NO_CONTENT)
  uncheck(
    @CurrentUser() user: AuthUser,
    @Param() { id, date }: PlannerHabitCheckParams,
  ) {
    return this.habits.uncheck(user.id, id, date)
  }
}
