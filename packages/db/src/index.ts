import { PrismaPg } from '@prisma/adapter-pg'

import { PrismaClient } from './generated/prisma/client.js'

export * from './generated/prisma/client.js'
export * from './list-query.js'

/**
 * Build the node-postgres driver adapter from a postgresql:// URL. `?schema=<name>` (as for the
 * Prisma CLI) selects the Postgres schema, so several apps can share one database, one schema each;
 * the adapter ignores it in the URL, so it is passed as an option.
 *
 * The adapter only qualifies the queries Prisma builds with that schema. Raw SQL (`$queryRaw`)
 * is not qualified, so the connection's `search_path` is set to the schema too: without it,
 * `SELECT … FROM planner_tasks` looked in `public` and failed on a server whose tables live in
 * another schema.
 */
export function createAdapter(databaseUrl: string) {
  const url = new URL(databaseUrl)
  const schema = url.searchParams.get('schema') ?? undefined
  url.searchParams.delete('schema')
  if (schema !== undefined && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema))
    throw new Error(`Invalid Postgres schema name in DATABASE_URL: ${schema}`)
  return new PrismaPg(
    {
      connectionString: url.toString(),
      // The adapter reads timestamptz as UTC: a server with another TimeZone would shift them
      options: ['-c timezone=UTC', schema && `-c search_path=${schema}`]
        .filter(Boolean)
        .join(' '),
    },
    { schema },
  )
}

export function createPrismaClient(databaseUrl: string) {
  return new PrismaClient({ adapter: createAdapter(databaseUrl) })
}
