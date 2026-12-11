import { cache } from 'react'

import { cookies } from 'next/headers'

import type { Me } from '@repo/types'

import { apiFetch } from '@/lib/api'
import { authCookies } from '@/lib/env'

/**
 * The signed-in user, or null (no session, or the api cannot be reached; proxy.ts redirects
 * pages). Server only; one api call per request however many layouts and pages ask.
 */
export const currentUser = cache(async (): Promise<Me | null> => {
  if (!(await cookies()).has(authCookies.access)) return null
  return apiFetch<Me>('/auth/me', { cache: 'no-store' }).catch(() => null)
})
