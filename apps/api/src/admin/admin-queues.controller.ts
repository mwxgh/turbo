import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { ThrottlerGuard } from '@nestjs/throttler'

import { Roles } from '@repo/nest-common/auth/nest'

import { AdminQueuesService } from './admin-queues.service'
import { QueueJobsQueryDto } from './dto/queue-jobs-query.dto'

/** BullMQ queues: counts, failed jobs, retry / remove. Admins only. */
@UseGuards(ThrottlerGuard)
@Roles('ADMIN')
@ApiTags('admin')
@Controller('admin/queues')
export class AdminQueuesController {
  constructor(private readonly queues: AdminQueuesService) {}

  @Get()
  summary() {
    return this.queues.summary()
  }

  @Get(':name/jobs')
  jobs(@Param('name') name: string, @Query() { state }: QueueJobsQueryDto) {
    return this.queues.jobs(name, state)
  }

  @Post(':name/jobs/:id/retry')
  @HttpCode(204)
  retry(@Param('name') name: string, @Param('id') id: string) {
    return this.queues.retry(name, id)
  }

  @Delete(':name/jobs/:id')
  @HttpCode(204)
  remove(@Param('name') name: string, @Param('id') id: string) {
    return this.queues.remove(name, id)
  }
}
