import { AppEnv } from '../env/app-env.js'

/** Cookies the api sets for browsers (httpOnly): short-lived access JWT, rotating refresh token. */
export interface AuthCookieNames {
  access: string
  refresh: string
}

/**
 * Cookie names per environment. prod keeps the plain names; every other env gets a prefix
 * (`stg_access_token`), because prod cookies are set on the parent domain
 * (`COOKIE_DOMAIN=example.com`) and browsers also send them to `*.stg.example.com`:
 * same names would mix sessions (and hand prod tokens to stg).
 */
export function authCookieNames(appEnv: AppEnv): AuthCookieNames {
  const prefix = appEnv === AppEnv.Prod ? '' : `${appEnv}_`
  return { access: `${prefix}access_token`, refresh: `${prefix}refresh_token` }
}

/**
 * Native clients (mobile) send `x-auth-transport: token` to get the tokens in the response body
 * (and send them back as `Authorization: Bearer` / `{ refreshToken }`); browsers use the cookies.
 */
export const AUTH_TRANSPORT_HEADER = 'x-auth-transport'
export const AUTH_TRANSPORT_TOKEN = 'token'

/**
 * Only same-site paths (`/x`, never `//evil.com`, `https://…` or `/\t/evil.com`): no open redirect.
 * Resolved like a browser does (it drops tabs and newlines, reads `\` as `/`), returned normalized.
 */
export function safeNext(next: unknown, fallback = '/'): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback
  const base = 'http://same.site'
  const url = new URL(next, base)
  return url.origin === base
    ? `${url.pathname}${url.search}${url.hash}`
    : fallback
}
