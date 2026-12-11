import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

/**
 * Service URLs for e2e tests. Tests write and delete data, so they never run against a remote
 * server by accident: the dev `.env` may point DATABASE_URL / REDIS_URL at a shared server.
 */

/**
 * localhost, loopback, or a single-label name (Docker / CI service: `postgres`, `redis`). IPv6
 * literals have no '.' either: only `::1` counts as local.
 */
export function isLocalHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, '')
  if (host.includes(':')) return host === '::1'
  return host === 'localhost' || /^127\./.test(host) || !host.includes('.')
}

/** Throws unless `url` is local, or was set explicitly through `explicitVar`. */
export function assertLocalUrl(url, name, explicitVar) {
  if (process.env[explicitVar]) return url
  const { hostname } = new URL(url)
  if (!isLocalHost(hostname))
    throw new Error(
      `e2e tests refuse to use ${name} on "${hostname}" (not local). ` +
        `Start local services (pnpm infra:up) or set ${explicitVar} explicitly.`,
    )
  return url
}

/**
 * Redis for e2e: TEST_REDIS_URL, else REDIS_URL's host when local (default 127.0.0.1:6379),
 * always on logical database 15 so tests never touch dev keys.
 */
export function testRedisUrl() {
  if (process.env.TEST_REDIS_URL) return process.env.TEST_REDIS_URL
  const base = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379'
  const url = new URL(
    isLocalHost(new URL(base).hostname) ? base : 'redis://127.0.0.1:6379',
  )
  url.pathname = '/15'
  return url.toString()
}

/** Elasticsearch for e2e: TEST_ELASTICSEARCH_URL, else ELASTICSEARCH_URL when local, else 127.0.0.1:9200. */
export function testElasticsearchUrl() {
  if (process.env.TEST_ELASTICSEARCH_URL)
    return process.env.TEST_ELASTICSEARCH_URL
  const base = process.env.ELASTICSEARCH_URL ?? 'http://127.0.0.1:9200'
  return isLocalHost(new URL(base).hostname) ? base : 'http://127.0.0.1:9200'
}

/** DATABASE_URL of .env.test, overridden by .env.test.local (never .env: it may be a server). */
function testEnvDatabaseUrl() {
  let url
  for (const file of ['.env.test', '.env.test.local'])
    if (existsSync(file))
      url = parseEnv(readFileSync(file, 'utf8')).DATABASE_URL ?? url
  return url
}

/**
 * Database for the vitest e2e tests of a Nest app (run from the app's folder): TEST_DATABASE_URL,
 * else DATABASE_URL from the process environment (CI sets it for its Postgres service; `.env` is
 * never loaded), else the one of .env.test(.local) – with "_test" appended to the database name
 * (`app_e2e_test` locally: apart from Playwright's `app_e2e`). Never a remote server unless
 * TEST_DATABASE_URL says so.
 *
 * `app` gives an app its own database (`app_e2e_<app>_test`) when its e2e run at the same time as
 * another app's (turbo runs them in parallel): two `migrate deploy` racing to create one database
 * fail (P2002 on `datname`), and one suite's cleanup would delete the other's rows.
 */
export function testDatabaseUrl(app) {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL
  const base = process.env.DATABASE_URL ?? testEnvDatabaseUrl()
  if (!base)
    throw new Error('Set DATABASE_URL in .env.test or TEST_DATABASE_URL')

  const url = new URL(base)
  const name = url.pathname.slice(1)
  const dbName = name.replace(/_test$/, '')
  url.pathname = `/${dbName}${app ? `_${app}` : ''}_test`
  return assertLocalUrl(url.toString(), 'DATABASE_URL', 'TEST_DATABASE_URL')
}

/** Vitest globalSetup: create the test database if needed and apply all migrations (once per run). */
export function migrateTestDatabase(app) {
  const dbDir = fileURLToPath(new URL('../../db', import.meta.url))
  execFileSync('node_modules/.bin/prisma', ['migrate', 'deploy'], {
    cwd: dbDir,
    stdio: 'pipe',
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(app),
      PRISMA_HIDE_UPDATE_MESSAGE: '1',
    },
  })
}
