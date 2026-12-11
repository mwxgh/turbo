import { Inject } from '@nestjs/common'

/** DI token of the Redis connection the queues share (no keyPrefix; see `QueueModuleOptions.consumer`). */
export const QUEUE_CONNECTION = Symbol('QUEUE_CONNECTION')
export const InjectQueueConnection = () => Inject(QUEUE_CONNECTION)
