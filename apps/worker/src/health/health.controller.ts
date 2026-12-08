import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { InjectRedis, type Redis, pingRedis } from '@repo/infra/redis'
import { probe } from '@repo/utils'

import { env } from '../env'

const TIMEOUT_MS = 2_000

// Docker healthcheck of the worker (no auth guard in this app)
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name)

  constructor(
    private readonly prisma: PrismaService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  /**
   * Liveness: 200 while the process runs. Never touches the database or Redis, so an
   * outage of a dependency does not make the orchestrator restart every instance.
   */
  @Get('live')
  live() {
    return {
      status: 'ok',
      service: 'worker',
      env: env.APP_ENV,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }
  }

  /**
   * Readiness: 200 when the worker, its database and Redis respond; 503 otherwise (load balancers,
   * Docker `service_healthy`). `/health` is kept as an alias of `/health/ready`.
   */
  @Get(['', 'ready'])
  async check() {
    const [database, redis] = await Promise.all([
      probe(
        () => this.prisma.$queryRaw`SELECT 1`,
        TIMEOUT_MS,
        (error) => this.logger.warn(`Database check failed: ${String(error)}`),
      ),
      pingRedis(this.redis, TIMEOUT_MS, (error) =>
        this.logger.warn(`Redis check failed: ${String(error)}`),
      ),
    ])
    if (database === 'down' || redis === 'down') {
      throw new ServiceUnavailableException({
        status: 'error',
        service: 'worker',
        checks: { database, redis },
      })
    }
    return {
      status: 'ok',
      service: 'worker',
      env: env.APP_ENV,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      checks: { database, redis },
    }
  }
}
