import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'

import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { type Socket, io } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { RevokedSessions } from '@repo/nest-common/auth'
import {
  type ClientToServerEvents,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
} from '@repo/socket-events'

import { AppModule } from '../src/app.module'
import { configureApp } from '../src/app.setup'
import { testToken } from './auth'

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

describe('Socket gateway (e2e)', () => {
  let app: INestApplication
  let url: string
  const clients: Client[] = []

  const connect = async (): Promise<Client> => {
    const client: Client = io(url, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: await testToken() },
    })
    clients.push(client)
    await new Promise<void>((resolve, reject) => {
      client.once('connect', resolve)
      client.once('connect_error', reject)
    })
    return client
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()
    app = configureApp(moduleRef.createNestApplication({ logger: false }))
    await app.listen(0, '127.0.0.1')
    const { port } = app.getHttpServer().address() as AddressInfo
    url = `http://127.0.0.1:${port}${SOCKET_NAMESPACE}`
  })

  afterEach(() => {
    for (const client of clients.splice(0)) client.disconnect()
  })

  afterAll(async () => {
    await app.close()
  })

  it('accepts a valid access token', async () => {
    const client = await connect()
    expect(client.connected).toBe(true)
  })

  it('refuses connections without a valid access token', async () => {
    for (const auth of [{}, { token: 'forged' }]) {
      const client: Client = io(url, {
        transports: ['websocket'],
        forceNew: true,
        auth,
      })
      clients.push(client)
      const error = await new Promise<Error>((resolve) =>
        client.once('connect_error', resolve),
      )
      expect(error.message).toBe('unauthorized')
    }
  })

  it('refuses the token of a session the api signed out', async () => {
    const sessionId = randomUUID()
    // What the api's AuthService does on logout (same Redis, same key prefix)
    await app.get(RevokedSessions).revoke(sessionId)
    const client: Client = io(url, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: await testToken(sessionId) },
    })
    clients.push(client)
    const error = await new Promise<Error>((resolve) =>
      client.once('connect_error', resolve),
    )
    expect(error.message).toBe('unauthorized')
  })

  it('serves the health endpoint', async () => {
    const res = await fetch(new URL('/socket/health', url))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toMatchObject({
      status: 'ok',
      service: 'socket',
      env: 'dev',
    })
  })

  it('serves liveness without dependency checks', async () => {
    const res = await fetch(new URL('/socket/health/live', url))
    expect(res.status).toBe(200)
    const body: unknown = await res.json()
    expect(body).toMatchObject({ status: 'ok', service: 'socket' })
    expect(body).not.toHaveProperty('checks')
  })
})
