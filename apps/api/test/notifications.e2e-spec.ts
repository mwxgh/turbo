import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import { AccessTokens } from '@repo/nest-common/auth'

import { NotificationsService } from '../src/notifications/notifications.service'
import { RemindersService } from '../src/planner/reminders.service'
import { createApp } from './create-app'

interface Page {
  items: { id: string; title: string; kind: string; readAt: string | null }[]
  total: number
}

describe('Notifications (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  let user: { id: string; token: string }
  let other: { id: string; token: string }
  let admin: { id: string; token: string }

  async function signedIn(role: 'USER' | 'ADMIN' = 'USER') {
    const row = await prisma.user.create({
      data: { email: `notify-${randomUUID()}@test.local`, role },
    })
    const token = await app
      .get(AccessTokens)
      .sign({ id: row.id, sessionId: randomUUID(), role })
    return { id: row.id, token: `Bearer ${token}` }
  }

  const http = () => request(app.getHttpServer())
  const get = (who: { token: string }, path: string) =>
    http().get(`/api/notifications${path}`).set('authorization', who.token)
  const post = (who: { token: string }, path: string, body?: object) =>
    http()
      .post(`/api/notifications${path}`)
      .set('authorization', who.token)
      .send(body)

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
    user = await signedIn()
    other = await signedIn()
    admin = await signedIn('ADMIN')
  })

  afterAll(async () => {
    await app.close()
  })

  it('needs a signed-in user', async () => {
    await http().get('/api/notifications').expect(401)
  })

  it('lists, counts and marks read only the own notifications, once per dedupe key', async () => {
    const service = app.get(NotificationsService)
    const input = { kind: 'JOB_DONE' as const, title: 'Xong', dedupeKey: 'k1' }
    await service.notify([user.id], input)
    await service.notify([user.id], input)
    await service.notify([user.id], { kind: 'JOB_FAILED', title: 'Lỗi' })

    const page = (await get(user, '?sortBy=createdAt&sortDir=desc').expect(200))
      .body as Page
    expect(page.total).toBe(2)
    expect(page.items[0]).toMatchObject({ title: 'Lỗi', readAt: null })
    expect(page.items[0]).not.toHaveProperty('userId')
    expect((await get(user, '/unread-count').expect(200)).body).toEqual({
      count: 2,
    })

    await post(other, `/${page.items[0]!.id}/read`).expect(404)
    await post(user, `/${page.items[0]!.id}/read`).expect(204)
    expect((await get(user, '/unread-count')).body).toEqual({ count: 1 })
    expect((await post(user, '/read-all').expect(200)).body).toEqual({
      updated: 1,
    })
    expect((await get(other, '').expect(200)).body).toMatchObject({ total: 0 })
  })

  it('lets only admins announce to every user', async () => {
    await post(user, '/announcements', { title: 'Hi' }).expect(403)
    await post(admin, '/announcements', { title: 'Hi', href: '//evil' }).expect(
      400,
    )
    const sent = await post(admin, '/announcements', {
      title: 'Bảo trì tối nay',
      href: '/lingo',
    }).expect(201)
    expect((sent.body as { sent: number }).sent).toBeGreaterThanOrEqual(3)
    const page = (await get(other, '?filter[kind]=ANNOUNCEMENT')).body as Page
    expect(page.items[0]).toMatchObject({
      title: 'Bảo trì tối nay',
      kind: 'ANNOUNCEMENT',
    })
  })

  it('puts due cards in today’s agenda and nudges them once a day', async () => {
    const card = await prisma.lingoCard.findFirst({ select: { id: true } })
    if (!card) return // no vocabulary in this database
    await prisma.lingoCardState.create({
      data: {
        userId: user.id,
        cardId: card.id,
        due: new Date(Date.now() - 3600_000),
        stability: 1,
        difficulty: 5,
        elapsedDays: 0,
        scheduledDays: 0,
        learningSteps: 0,
        reps: 1,
        lapses: 0,
        state: 2,
      },
    })
    const agenda = await http()
      .get('/api/planner/agenda')
      .set('authorization', user.token)
      .expect(200)
    expect(agenda.body).toContainEqual(
      expect.objectContaining({
        key: 'lingo:review',
        title: '1 thẻ từ vựng cần ôn',
        done: false,
      }),
    )
    const reminders = app.get(RemindersService)
    await reminders.send('evening')
    await reminders.send('evening')
    const page = (await get(user, '?filter[kind]=PLANNER_REMINDER'))
      .body as Page
    expect(page.total).toBe(1)
    expect(page.items[0]!.title).toBe('Còn dở hôm nay: 1 thẻ')
  })
})
