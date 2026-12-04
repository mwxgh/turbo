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
  CreatePlannerNoteDto,
  UpdatePlannerNoteDto,
} from './dto/planner-note.dto'
import { notesListSpec } from './notes.list-spec'
import { NotesService } from './notes.service'

/** The signed-in user's notes. */
@UseGuards(ThrottlerGuard)
@ApiTags('planner')
@Controller('planner/notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  @ApiListQuery(notesListSpec)
  list(@CurrentUser() user: AuthUser, @Query() query: ListQueryDto) {
    return this.notes.list(user.id, query)
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: CreatePlannerNoteDto) {
    return this.notes.create(user.id, body)
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdatePlannerNoteDto,
  ) {
    return this.notes.update(user.id, id, body)
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.notes.remove(user.id, id)
  }
}
