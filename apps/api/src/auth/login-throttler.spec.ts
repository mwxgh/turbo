import type { ExecutionContext } from '@nestjs/common'

import { describe, expect, it } from 'vitest'

import { loginThrottler } from './login-throttler'

const context = (body: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext

describe('loginThrottler', () => {
  it('counts sign-ins per account, however the login is typed', async () => {
    const tracker = (body: unknown) =>
      loginThrottler.getTracker!({ body }, context(body))
    expect(await tracker({ login: ' Jane@Example.com ' })).toBe(
      'login:jane@example.com',
    )
    expect(await tracker({ login: 'jane@example.com' })).toBe(
      await tracker({ login: 'JANE@example.com' }),
    )
  })

  it('leaves requests without a login alone', () => {
    const skip = (body: unknown) => loginThrottler.skipIf!(context(body))
    expect(skip({ login: 'jane' })).toBe(false)
    for (const body of [undefined, {}, { login: '' }, { login: 1 }])
      expect(skip(body)).toBe(true)
  })
})
