import { migrateTestDatabase } from '@repo/vitest-config/test-env'

/** Create the test database if needed and apply all migrations (once per run). */
export default function setup() {
  migrateTestDatabase()
}
