import { defineConfig, mergeConfig } from 'vitest/config'

import { nestE2eConfig } from '@repo/vitest-config/nest'
import { testDatabaseUrl, testRedisUrl } from '@repo/vitest-config/test-env'

// Own Redis database: the api e2e (database 15) runs at the same time and queues jobs that this
// worker's processors would otherwise take from under it
const redisUrl = new URL(testRedisUrl())
redisUrl.pathname = '/13'

export default mergeConfig(
  nestE2eConfig,
  defineConfig({
    test: {
      env: {
        // Own database (app_e2e_worker_test locally): the api e2e runs at the same time
        DATABASE_URL: testDatabaseUrl('worker'),
        REDIS_URL: redisUrl.toString(),
        NODE_ENV: 'test',
        LOG_LEVEL: 'silent',
      },
      globalSetup: ['./test/global-setup.ts'],
    },
  }),
)
