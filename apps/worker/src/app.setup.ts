import type { INestApplication } from '@nestjs/common'

/** Global setup shared by `main.ts` and the e2e tests. */
export function configureApp(app: INestApplication): INestApplication {
  // The only HTTP route is /worker/health
  app.setGlobalPrefix('worker')
  // SIGTERM (docker stop): stop the crons, close Prisma / Redis
  app.enableShutdownHooks()
  return app
}
