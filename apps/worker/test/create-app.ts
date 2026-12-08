import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { PrismaService } from '@repo/db/nest'

import { AppModule } from '../src/app.module'
import { configureApp } from '../src/app.setup'

/** The real worker (same global setup as main.ts) on the test database. */
export async function createApp(): Promise<{
  app: INestApplication
  prisma: PrismaService
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile()
  const app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.init()
  return { app, prisma: app.get(PrismaService) }
}
