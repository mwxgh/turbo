import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Throttle, ThrottlerGuard } from '@nestjs/throttler'

import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import { DailyService } from './daily.service'
import {
  DailyPracticeDto,
  DailyStepDto,
  DailyWritingDto,
} from './dto/daily.dto'

/** Each correction costs model tokens. */
const WRITING_LIMIT = { default: { limit: 10, ttl: 60_000 } }

@UseGuards(ThrottlerGuard)
@ApiTags('lingo')
@Controller('lingo/daily/:exam')
export class DailyController {
  constructor(private readonly daily: DailyService) {}

  @Get()
  plan(@CurrentUser() user: AuthUser, @Param('exam') exam: string) {
    return this.daily.plan(user.id, exam)
  }

  /** Marks a step of today as done */
  @Post('steps')
  @HttpCode(HttpStatus.NO_CONTENT)
  finish(
    @CurrentUser() user: AuthUser,
    @Param('exam') exam: string,
    @Body() body: DailyStepDto,
  ) {
    return this.daily.finish(user.id, exam, body.step)
  }

  /** Starts the attempt of a question step */
  @Post('practice')
  practice(
    @CurrentUser() user: AuthUser,
    @Param('exam') exam: string,
    @Body() body: DailyPracticeDto,
  ) {
    return this.daily.practice(user.id, exam, body.step)
  }

  /** Saves what the learner wrote and returns the AI correction (null without one) */
  @Post('writing')
  @Throttle(WRITING_LIMIT)
  @HttpCode(HttpStatus.OK)
  write(
    @CurrentUser() user: AuthUser,
    @Param('exam') exam: string,
    @Body() body: DailyWritingDto,
  ) {
    return this.daily.write(user.id, exam, body.text)
  }
}
