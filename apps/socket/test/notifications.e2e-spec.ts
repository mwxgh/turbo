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

describe('Notifications (e2e)', () => {
  let app: INestApplication
  let url: string

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()
    app = configureApp(moduleRef.createNestApplication({ logger: false }))
    await app.listen(0, '127.0.0.1')
    const { port } = app.getHttpServer().address() as AddressInfo
    url = `http://127.0.0.1:${port}${SOCKET_NAMESPACE}`
  })

  afterAll(async () => {
    await app.close()
  })

  it("delivers what the api emits to the user's room only", async () => {
    const connect = async (userId: string) => {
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
    const me = randomUUID()
    const [mine, other] = await Promise.all([
      connect(me),
      connect(randomUUID()),
    ])
    const otherGot: NotificationPayload[] = []
    other.on('notification:new', (n) => otherGot.push(n))
    const received = new Promise<NotificationPayload>((resolve) =>
      mine.once('notification:new', resolve),
    )

    // What the api does (apps/api/src/notifications): emit through Redis, no socket server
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
      app.get<Redis>(REDIS),
      `${env.redisKeyPrefix}socket.io`,
    )
      .of(SOCKET_NAMESPACE)
      .to(userRoom(me))
      .emit('notification:new', payload)

    await expect(received).resolves.toEqual(payload)
    expect(otherGot).toEqual([])
    mine.disconnect()
    other.disconnect()
  })
})
