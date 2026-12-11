import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'

import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'

import { type Socket, io } from 'socket.io-client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { REDIS, type Redis } from '@repo/infra/redis'
import { createSocketEmitter } from '@repo/infra/redis/socket-emitter'
import {
  type ClientToServerEvents,
  type NotificationPayload,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  userRoom,
} from '@repo/socket-events'

import { AppModule } from '../src/app.module'
import { configureApp } from '../src/app.setup'
import { env } from '../src/env'
import { testToken } from './auth'

type Client = Socket<ServerToClientEvents, ClientToServerEvents>

/** One socket server instance, like a replica behind a load balancer. */
async function startInstance() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile()
  const app = configureApp(moduleRef.createNestApplication({ logger: false }))
  await app.listen(0, '127.0.0.1')
  const { port } = app.getHttpServer().address() as AddressInfo
  return { app, url: `http://127.0.0.1:${port}${SOCKET_NAMESPACE}` }
}

async function connect(url: string, userId: string): Promise<Client> {
  const client: Client = io(url, {
    transports: ['websocket'],
    forceNew: true,
    auth: { token: await testToken(randomUUID(), userId) },
  })
  await new Promise<void>((resolve, reject) => {
    client.once('connect', resolve)
    client.once('connect_error', reject)
  })
  return client
}

describe('Scale-out through the Redis adapter (e2e)', () => {
  const apps: INestApplication[] = []
  const clients: Client[] = []
  let urls: string[]

  beforeAll(async () => {
    const instances = [await startInstance(), await startInstance()]
    apps.push(...instances.map((i) => i.app))
    urls = instances.map((i) => i.url)
  })

  afterAll(async () => {
    for (const client of clients) client.disconnect()
    await Promise.all(apps.map((app) => app.close()))
  })

  it('reports Redis in the health check', async () => {
    const res = await fetch(new URL('/socket/health', urls[0]))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toMatchObject({
      checks: { redis: 'up' },
    })
  })

  it("delivers one emit to the user's sockets on every instance", async () => {
    // Unique user: other test runs on the same Redis never interfere
    const me = randomUUID()
    const [tab1, tab2] = await Promise.all(urls.map((url) => connect(url, me)))
    clients.push(tab1!, tab2!)
    const received = [tab1!, tab2!].map(
      (client) =>
        new Promise<NotificationPayload>((resolve) =>
          client.once('notification:new', resolve),
        ),
    )

    const payload: NotificationPayload = {
      id: randomUUID(),
      kind: 'ANNOUNCEMENT',
      title: 'Xin chào',
      body: '',
      href: null,
      readAt: null,
      createdAt: new Date().toISOString(),
    }
    createSocketEmitter<ServerToClientEvents>(
      apps[0]!.get<Redis>(REDIS),
      `${env.redisKeyPrefix}socket.io`,
    )
      .of(SOCKET_NAMESPACE)
      .to(userRoom(me))
      .emit('notification:new', payload)

    await expect(Promise.all(received)).resolves.toEqual([payload, payload])
  })
})
