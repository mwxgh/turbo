import { Inject } from '@nestjs/common'

/** DI token of the Redis connection the queues share (`maxRetriesPerRequest: null`, no keyPrefix). */
export const QUEUE_CONNECTION = Symbol('QUEUE_CONNECTION')
export const InjectQueueConnection = () => Inject(QUEUE_CONNECTION)
