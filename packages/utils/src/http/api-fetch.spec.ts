import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, createApiFetch } from './api-fetch.js'

const BASE = 'http://api.test/api'
const apiFetch = createApiFetch(() => BASE)

const respond = (status: number, body?: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
    }),
  )

describe('createApiFetch', () => {
  afterEach(() => vi.restoreAllMocks())

  it('calls the base URL with JSON headers and returns the body', async () => {
    const fetchMock = respond(200, { id: 1 })

    await expect(
      apiFetch('/planner/tasks', {
        method: 'POST',
        body: '{}',
        headers: { 'x-trace': 't1' },
      }),
    ).resolves.toEqual({ id: 1 })
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/planner/tasks`, {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json', 'x-trace': 't1' },
    })
  })

  it('sends no content-type on GET (no CORS preflight)', async () => {
    const fetchMock = respond(200, {})
    await apiFetch('/health')
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/health`, { headers: {} })
  })

  it('returns null for 204 No Content', async () => {
    respond(204)
    await expect(
      apiFetch('/planner/tasks/1', { method: 'DELETE' }),
    ).resolves.toBeNull()
  })

  it('throws ApiError with status, body and the Nest message', async () => {
    respond(400, {
      statusCode: 400,
      message: ['message should not be empty', 'too long'],
    })

    const error = await apiFetch('/planner/tasks').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      message: 'message should not be empty, too long',
      body: { message: ['message should not be empty', 'too long'] },
    })
  })

  it('falls back to the status when the body has no message', async () => {
    respond(502)
    await expect(apiFetch('/planner/tasks')).rejects.toThrow(
      'API request failed with status 502',
    )
  })

  it('raw returns the Response untouched, ApiError on failure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('PK', {
        status: 200,
        headers: { 'content-type': 'application/zip' },
      }),
    )
    const res = await apiFetch.raw('/studio/generate', { method: 'POST' })
    expect(res.headers.get('content-type')).toBe('application/zip')
    await expect(res.text()).resolves.toBe('PK')

    respond(400, { message: ['Name: too short'] })
    await expect(apiFetch.raw('/studio/generate')).rejects.toMatchObject({
      status: 400,
      message: 'Name: too short',
    })
  })

  it('adds headers and credentials from the options', async () => {
    const fetchMock = respond(200, {})
    const authed = createApiFetch(() => BASE, {
      credentials: 'include',
      headers: () => Promise.resolve({ Authorization: 'Bearer t' }),
    })
    await authed('/me')
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/me`, {
      credentials: 'include',
      headers: { authorization: 'Bearer t' },
    })
  })

  it('refreshes once on 401 and retries, sharing one refresh between calls', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 401 })),
      )
    const onUnauthorized = vi.fn(() => {
      fetchMock.mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ ok: 1 }))),
      )
      return Promise.resolve(true)
    })
    const authed = createApiFetch(() => BASE, { onUnauthorized })

    await expect(Promise.all([authed('/a'), authed('/b')])).resolves.toEqual([
      { ok: 1 },
      { ok: 1 },
    ])
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('gives up with the 401 when the refresh fails', async () => {
    respond(401, { message: 'Unauthorized' })
    const authed = createApiFetch(() => BASE, {
      onUnauthorized: () => Promise.resolve(false),
    })
    await expect(authed('/me')).rejects.toMatchObject({ status: 401 })
  })
})
