import type { ThrottlerOptions } from '@nestjs/throttler'

import { env } from '../env'

/** The `login` a request signs in with (raw body: the throttler runs before validation). */
const loginOf = (req: Record<string, unknown>) => {
  const body = req.body as { login?: unknown } | undefined
  return typeof body?.login === 'string' ? body.login.trim().toLowerCase() : ''
}

/**
 * Sign-in attempts per account, whatever IP they come from (the per-IP limit alone lets guesses
 * spread over many IPs). Only requests that carry a `login` count.
 */
export const loginThrottler: ThrottlerOptions = {
  name: 'account',
  limit: env.AUTH_RATE_LIMIT,
  ttl: 15 * 60_000,
  skipIf: (context) =>
    !loginOf(context.switchToHttp().getRequest<Record<string, unknown>>()),
  getTracker: (req) => `login:${loginOf(req)}`,
}
