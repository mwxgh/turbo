import { describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => ({
  cookie: '',
  headers: new Headers(),
}))
vi.mock('next/headers', () => ({
  cookies: () => Promise.resolve({ toString: () => request.cookie }),
  headers: () => Promise.resolve(request.headers),
}))

const { forwardedHeaders } = await import('./api-server')

describe('forwardedHeaders', () => {
  it('forwards the cookies and the client IP set by the proxy', async () => {
    request.cookie = 'access_token=a'
    request.headers = new Headers({ 'x-forwarded-for': '203.0.113.7' })
    await expect(forwardedHeaders()).resolves.toEqual({
      cookie: 'access_token=a',
      'x-forwarded-for': '203.0.113.7',
    })
  })

  it('sends neither when the request has none', async () => {
    request.cookie = ''
    request.headers = new Headers()
    await expect(forwardedHeaders()).resolves.toEqual({})
  })
})
