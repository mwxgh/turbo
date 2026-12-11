import { cookies, headers } from 'next/headers'

import { setServerHeaders } from './api'

/** Headers forwarded to the api from a server-side call: the browser's cookies and its IP. */
export async function forwardedHeaders(): Promise<Record<string, string>> {
  const cookie = (await cookies()).toString()
  // Caddy sets X-Forwarded-For to the client IP: the api (TRUST_PROXY=1) rate-limits per client,
  // not every user together under the web server's IP
  const forwardedFor = (await headers()).get('x-forwarded-for')
  return {
    ...(cookie && { cookie }),
    ...(forwardedFor && { 'x-forwarded-for': forwardedFor }),
  }
}

// Server Components and Server Actions call the api as the signed-in user
setServerHeaders(forwardedHeaders)
