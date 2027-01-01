import { describe, expect, it } from 'vitest'

import { AppEnv } from '../env/app-env.js'
import { authCookieNames, safeNext } from './auth.js'

describe('authCookieNames', () => {
  it('keeps the plain names on prod', () => {
    expect(authCookieNames(AppEnv.Prod)).toEqual({
      access: 'access_token',
      refresh: 'refresh_token',
    })
  })

  it('prefixes every other environment', () => {
    expect(authCookieNames(AppEnv.Stg)).toEqual({
      access: 'stg_access_token',
      refresh: 'stg_refresh_token',
    })
    expect(authCookieNames(AppEnv.Dev).access).toBe('dev_access_token')
  })
})

describe('safeNext', () => {
  it('keeps same-site paths', () => {
    expect(safeNext('/planner/tasks?view=week#x')).toBe(
      '/planner/tasks?view=week#x',
    )
  })

  it('rejects anything that leaves the site', () => {
    for (const bad of [
      '//evil.com',
      '/\\evil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      '/\r\n/evil.com',
      'https://evil.com',
      '',
      undefined,
      ['/x'],
    ])
      expect(safeNext(bad)).toBe('/')
    expect(safeNext('//evil.com', '/home')).toBe('/home')
  })
})
