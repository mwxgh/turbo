import { EnumField } from '@repo/nest-common'

import { JOB_STATES, type JobState } from '../admin-queues.service'

export class QueueJobsQueryDto {
  @EnumField(JOB_STATES, { optional: true })
  state: JobState = 'failed'
}
