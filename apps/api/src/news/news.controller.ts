import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { type AuthUser, CurrentUser } from '@repo/nest-common/auth/nest'

import { NewsQueryDto } from './dto/news-query.dto'
import { NewsTopicsDto } from './dto/news-topics.dto'
import { VnExpressQueryDto } from './dto/vnexpress-query.dto'
import { NewsService } from './news.service'

/** Tech news on the home page (per-user topics), and the in-app reader. Static paths before `:id`. */
@UseGuards(ThrottlerGuard)
@ApiTags('news')
@Controller('news')
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: NewsQueryDto) {
    return this.news.list(user.id, query.tag)
  }

  /** VnExpress stories of one feed (summaries; read on vnexpress.net) */
  @Get('vnexpress')
  vnexpress(@Query() query: VnExpressQueryDto) {
    return this.news.vnexpress(query.category)
  }

  /** Tags offered in the topic picker */
  @Get('tags')
  tags() {
    return this.news.popularTags()
  }

  /** The signed-in user's topics (the tabs) */
  @Get('topics')
  topics(@CurrentUser() user: AuthUser) {
    return this.news.topics(user.id)
  }

  @Put('topics')
  setTopics(@CurrentUser() user: AuthUser, @Body() body: NewsTopicsDto) {
    return this.news.setTopics(user.id, body.tags)
  }

  @Get(':id')
  article(@Param('id', ParseIntPipe) id: number) {
    return this.news.article(id)
  }
}
