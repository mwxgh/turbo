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
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { ApiListQuery, ListQueryDto } from '@repo/nest-common'
import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import {
  CreatePlannerJournalEntryDto,
  UpdatePlannerJournalEntryDto,
} from './dto/planner-journal.dto'
import { journalListSpec } from './journal.list-spec'
import { JournalService } from './journal.service'

/** The signed-in user's journal entries. */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/journal')
export class JournalController {
  constructor(private readonly journal: JournalService) {}

  @Get()
  @ApiListQuery(journalListSpec)
  list(@CurrentUser() user: AuthUser, @Query() query: ListQueryDto) {
    return this.journal.list(user.id, query)
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() body: CreatePlannerJournalEntryDto,
  ) {
    return this.journal.create(user.id, body)
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdatePlannerJournalEntryDto,
  ) {
    return this.journal.update(user.id, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.journal.remove(user.id, id)
  }
}
