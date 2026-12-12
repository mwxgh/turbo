import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AccessTokens } from '@repo/nest-common/auth'

import { createApp } from './create-app'

// Only requests rejected before DEV.to is called: e2e stays off the network
describe('News (e2e)', () => {
  let app: INestApplication
  let token: string

  beforeAll(async () => {
    let prisma
    ;({ app, prisma } = await createApp())
    const user = await prisma.user.create({
      data: { email: `news-${randomUUID()}@test.local` },
    })
    token = `Bearer ${await app
      .get(AccessTokens)
      .sign({ id: user.id, sessionId: randomUUID(), role: 'USER' })}`
  })

  afterAll(async () => {
    await app.close()
  })

  const get = (path: string) =>
    request(app.getHttpServer()).get(path).set('authorization', token)

  it('needs a signed-in user', async () => {
    await request(app.getHttpServer()).get('/api/news').expect(401)
  })

  it('filters only by one of the user’s topics', async () => {
    await get('/api/news?tag=nodejs').expect(400)
    await get('/api/news?tag=Not%20a%20tag').expect(400)
  })

  it('gives the default topics until the user picks some', async () => {
    const res = await get('/api/news/topics').expect(200)
    expect(res.body).toEqual(['ai', 'blockchain', 'cloud', 'data', 'devops'])
  })

  it('validates the picked topics before asking DEV.to', async () => {
    const put = (tags: string[]) =>
      request(app.getHttpServer())
        .put('/api/news/topics')
        .set('authorization', token)
        .send({ tags })
    await put(['Not a tag']).expect(400)
    await put(['ai', 'ai']).expect(400)
  })

  it('takes a numeric article id', async () => {
    await get('/api/news/abc').expect(400)
  })
})
