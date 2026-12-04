import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import { AccessTokens } from '@repo/nest-common/auth'
import { toDateKey } from '@repo/utils'

import { createApp } from './create-app'

interface Task {
  id: string
  title: string
  status: string
  date: string | null
  startMinute: number | null
  position: number
  completedAt: string | null
}

interface Habit {
  id: string
  name: string
  days: string[]
  streak: { current: number; best: number }
}

interface Page<T> {
  items: T[]
  total: number
}

describe('Planner (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  let owner: string
  let other: string

  async function userToken() {
    const user = await prisma.user.create({
      data: { email: `planner-${randomUUID()}@test.local` },
    })
    const token = await app
      .get(AccessTokens)
      .sign({ id: user.id, sessionId: randomUUID(), role: 'USER' })
    return `Bearer ${token}`
  }

  const http = () => request(app.getHttpServer())
  const tasks = '/api/planner/tasks'

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
    owner = await userToken()
    other = await userToken()
  })

  afterAll(async () => {
    await app.close()
  })

  it('needs a signed-in user', async () => {
    await http().get(`${tasks}?from=2026-11-01&to=2026-11-30`).expect(401)
  })

  it('creates, moves and deletes a task of the owner only', async () => {
    const created = await http()
      .post(tasks)
      .set('authorization', owner)
      .send({ title: 'Standup', date: '2026-11-24', startMinute: 540 })
      .expect(201)
    const task = created.body as Task
    expect(task).toMatchObject({
      title: 'Standup',
      status: 'TODO',
      date: '2026-11-24T00:00:00.000Z',
      startMinute: 540,
      position: 1,
    })
    const backlog = await http()
      .post(tasks)
      .set('authorization', owner)
      .send({ title: 'Someday' })
      .expect(201)

    const range = await http()
      .get(`${tasks}?from=2026-11-01&to=2026-11-30`)
      .set('authorization', owner)
      .expect(200)
    expect((range.body as Task[]).map((t) => t.title)).toEqual([
      'Standup',
      'Someday',
    ])
    const outside = await http()
      .get(`${tasks}?from=2026-12-01&to=2026-12-31`)
      .set('authorization', owner)
      .expect(200)
    expect((outside.body as Task[]).map((t) => t.id)).toEqual([
      (backlog.body as Task).id,
    ])

    await http()
      .patch(`${tasks}/${task.id}`)
      .set('authorization', other)
      .send({ status: 'DONE' })
      .expect(404)
    const moved = await http()
      .patch(`${tasks}/${task.id}`)
      .set('authorization', owner)
      .send({ status: 'DOING', date: null, position: 0.5 })
      .expect(200)
    expect(moved.body).toMatchObject({
      status: 'DOING',
      date: null,
      position: 0.5,
    })

    await http()
      .delete(`${tasks}/${task.id}`)
      .set('authorization', other)
      .expect(404)
    await http()
      .delete(`${tasks}/${task.id}`)
      .set('authorization', owner)
      .expect(204)
  })

  it('rejects bad input', async () => {
    await http()
      .post(tasks)
      .set('authorization', owner)
      .send({ title: 'x', startMinute: 2000 })
      .expect(400)
    await http()
      .get(`${tasks}?from=2026-01-01&to=2026-12-31`)
      .set('authorization', owner)
      .expect(400)
  })

  it('stamps completedAt when a task is done and clears it when reopened', async () => {
    const { body } = await http()
      .post(tasks)
      .set('authorization', owner)
      .send({ title: 'Ship it' })
      .expect(201)
    const id = (body as Task).id
    const done = await http()
      .patch(`${tasks}/${id}`)
      .set('authorization', owner)
      .send({ status: 'DONE' })
      .expect(200)
    expect((done.body as Task).completedAt).toEqual(expect.any(String))
    const reopened = await http()
      .patch(`${tasks}/${id}`)
      .set('authorization', owner)
      .send({ status: 'TODO' })
      .expect(200)
    expect((reopened.body as Task).completedAt).toBeNull()
  })

  it('ticks habit days once, refuses the future and others’ habits', async () => {
    const habits = '/api/planner/habits'
    const today = toDateKey(new Date())
    const { body } = await http()
      .post(habits)
      .set('authorization', owner)
      .send({ name: 'Read 20 minutes', why: 'Calm evenings' })
      .expect(201)
    const id = (body as Habit).id
    await http()
      .post(habits)
      .set('authorization', owner)
      .send({ name: 'Read 20 minutes' })
      .expect(409)

    for (let i = 0; i < 2; i++)
      await http()
        .put(`${habits}/${id}/checks/${today}`)
        .set('authorization', owner)
        .expect(204)
    await http()
      .put(`${habits}/${id}/checks/2999-01-01`)
      .set('authorization', owner)
      .expect(400)
    await http()
      .put(`${habits}/${id}/checks/${today}`)
      .set('authorization', other)
      .expect(404)

    const list = await http()
      .get(habits)
      .set('authorization', owner)
      .expect(200)
    expect(list.body).toEqual([
      expect.objectContaining({
        id,
        days: [today],
        streak: { current: 1, best: 1 },
      }),
    ])
    const dash = await http()
      .get('/api/planner/dashboard')
      .set('authorization', owner)
      .expect(200)
    expect(dash.body).toMatchObject({
      today,
      stats: { habitsToday: { done: 1, total: 1 } },
    })

    // Someone else cannot clear it; the owner can, twice
    await http()
      .delete(`${habits}/${id}/checks/${today}`)
      .set('authorization', other)
      .expect(204)
    for (let i = 0; i < 2; i++)
      await http()
        .delete(`${habits}/${id}/checks/${today}`)
        .set('authorization', owner)
        .expect(204)
    const after = await http()
      .get(habits)
      .set('authorization', owner)
      .expect(200)
    expect((after.body as Habit[])[0]!.days).toEqual([])

    await http()
      .delete(`${habits}/${id}`)
      .set('authorization', other)
      .expect(404)
    await http()
      .delete(`${habits}/${id}`)
      .set('authorization', owner)
      .expect(204)
  })

  it('lists journal entries and notes of the owner only, with filters', async () => {
    const journal = '/api/planner/journal'
    const notes = '/api/planner/notes'
    const entry = await http()
      .post(journal)
      .set('authorization', owner)
      .send({ mood: 'GREAT', body: 'Finished the draft' })
      .expect(201)
    expect(entry.body).toMatchObject({
      date: `${toDateKey(new Date())}T00:00:00.000Z`,
    })
    await http()
      .post(journal)
      .set('authorization', owner)
      .send({ mood: 'TOUGH', body: 'Long meeting', date: '2026-11-02' })
      .expect(201)
    await http()
      .post(journal)
      .set('authorization', owner)
      .send({ mood: 'SAD', body: 'x' })
      .expect(400)

    const great = await http()
      .get(`${journal}?filter[mood]=GREAT`)
      .set('authorization', owner)
      .expect(200)
    expect(
      (great.body as Page<{ body: string }>).items.map((e) => e.body),
    ).toEqual(['Finished the draft'])
    const theirs = await http()
      .get(journal)
      .set('authorization', other)
      .expect(200)
    expect((theirs.body as Page<unknown>).total).toBe(0)

    await http()
      .post(notes)
      .set('authorization', owner)
      .send({ title: 'Old idea', tag: 'Ý tưởng' })
      .expect(201)
    const pinned = await http()
      .post(notes)
      .set('authorization', owner)
      .send({ title: 'Pinned plan', pinned: true })
      .expect(201)
    await http()
      .post(notes)
      .set('authorization', owner)
      .send({ title: 'Newest' })
      .expect(201)

    const list = await http().get(notes).set('authorization', owner).expect(200)
    expect(
      (list.body as Page<{ title: string }>).items.map((n) => n.title),
    ).toEqual(['Pinned plan', 'Newest', 'Old idea'])
    const tagged = await http()
      .get(`${notes}?keyword=idea&filter[tag]=${encodeURIComponent('Ý tưởng')}`)
      .set('authorization', owner)
      .expect(200)
    expect((tagged.body as Page<unknown>).total).toBe(1)

    const id = (pinned.body as { id: string }).id
    await http()
      .patch(`${notes}/${id}`)
      .set('authorization', other)
      .send({ pinned: false })
      .expect(404)
    const dash = await http()
      .get('/api/planner/dashboard')
      .set('authorization', owner)
      .expect(200)
    expect(dash.body).toMatchObject({
      checkin: { mood: 'GREAT', body: 'Finished the draft' },
      pinnedNotes: [{ title: 'Pinned plan' }],
    })
  })
})
