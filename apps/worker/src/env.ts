import { BaseEnv, IntField, UrlField, validateEnv } from '@repo/nest-common'

/** Environment variables: shared ones in BaseEnv. Property initializers are the defaults. */
export class Env extends BaseEnv {
  /** HTTP for `/worker/health` only (Docker healthcheck); never exposed publicly. */
  @IntField({ optional: true, min: 1, max: 65535 })
  PORT = 3003

  /** Same database as the api. */
  @UrlField({ protocols: ['postgres', 'postgresql'] })
  DATABASE_URL: string
}

export const env = validateEnv(Env)
