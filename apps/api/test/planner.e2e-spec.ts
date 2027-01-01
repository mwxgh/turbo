import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import { AccessTokens } from '@repo/nest-common/auth'
import { addDaysToKey, toDateKey } from '@repo/utils'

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

interface Entry {
  id: string
  action: string
  before: Record<string, unknown> | null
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
    })
  })

  it('brings a repeating task back after today once it is done, and rolls past days over to today', async () => {
    const mine = await userToken()
    const today = toDateKey(new Date())
    // Five weeks late
    const late = addDaysToKey(today, -35)
    const created = await http()
      .post(tasks)
      .set('authorization', mine)
      .send({ title: 'Weekly review', date: late, repeat: 'WEEKLY' })
      .expect(201)
    const id = (created.body as Task).id
    // Done twice (reopened in between): one next occurrence only
    for (const status of ['DONE', 'TODO', 'DONE'])
      await http()
        .patch(`${tasks}/${id}`)
        .set('authorization', mine)
        .send({ status })
        .expect(200)
    const range = await http()
      .get(`${tasks}?from=${late}&to=${addDaysToKey(today, 7)}`)
      .set('authorization', mine)
      .expect(200)
    // Done late: the next one comes on its weekday after today, not already overdue
    expect(
      (range.body as (Task & { repeat: string | null })[]).map((t) => [
        t.date?.slice(0, 10),
        t.status,
        t.repeat,
      ]),
    ).toEqual([
      [late, 'DONE', null],
      [addDaysToKey(today, 7), 'TODO', 'WEEKLY'],
    ])

    await http()
      .post(tasks)
      .set('authorization', mine)
      .send({ title: 'Call the bank', date: addDaysToKey(today, -10) })
      .expect(201)
    const rolled = await http()
      .post(`${tasks}/roll-over`)
      .set('authorization', mine)
      .expect(200)
    expect(rolled.body).toEqual({ moved: 1 })
    const dash = await http()
      .get('/api/planner/dashboard')
      .set('authorization', mine)
      .expect(200)
    expect(dash.body).toMatchObject({
      stats: { overdue: 0, tasksToday: { done: 0, total: 1 } },
      overdue: [],
    })
    expect(dash.body.tasks).toContainEqual(
      expect.objectContaining({
        title: 'Call the bank',
        date: `${today}T00:00:00.000Z`,
      }),
    )
    // The move is logged, so it can be undone
    const activity = await http()
      .get('/api/planner/activity')
      .set('authorization', mine)
      .expect(200)
    expect(JSON.stringify(activity.body)).toContain(addDaysToKey(today, -10))
  })

  it('lists only the caller’s tasks, filtered, searched and paged', async () => {
    const mine = await userToken()
    const theirs = await userToken()
    for (const [title, status, date] of [
      ['Write report', 'DONE', '2026-11-20'],
      ['Write plan', 'TODO', '2026-11-22'],
      ['Gym', 'TODO', '2026-11-22'],
    ]) {
      await http()
        .post(tasks)
        .set('authorization', mine)
        .send({ title, status, date })
        .expect(201)
    }
    await http()
      .post(tasks)
      .set('authorization', theirs)
      .send({ title: 'Write secret' })
      .expect(201)

    const page = await http()
      .get(`${tasks}/list`)
      .query({ keyword: 'write', sortBy: 'title', sortDir: 'asc', pageSize: 1 })
      .set('authorization', mine)
      .expect(200)
    const body = page.body as Page<Task>
    expect(body.total).toBe(2)
    expect(body.items.map((t) => t.title)).toEqual(['Write plan'])

    // "Overdue": not finished and dated before the 23rd (the date filter is by UTC day)
    const overdue = await http()
      .get(`${tasks}/list`)
      .query({
        filter: JSON.stringify({
          status: ['TODO', 'DOING'],
          date: { lt: '2026-11-23' },
        }),
      })
      .set('authorization', mine)
      .expect(200)
    expect(
      (overdue.body as Page<Task>).items.map((t) => t.title).sort(),
    ).toEqual(['Gym', 'Write plan'])

    await http()
      .get(`${tasks}/list?sortBy=userId`)
      .set('authorization', mine)
      .expect(400)
  })

  it('duplicates, logs every change and undoes one', async () => {
    const mine = await userToken()
    const theirs = await userToken()
    const created = await http()
      .post(tasks)
      .set('authorization', mine)
      .send({ title: 'Ship it', date: '2026-11-24' })
      .expect(201)
    const task = created.body as Task

    await http()
      .patch(`${tasks}/${task.id}`)
      .set('authorization', mine)
      .send({ status: 'DONE' })
      .expect(200)
    const copy = await http()
      .post(`${tasks}/${task.id}/duplicate`)
      .set('authorization', mine)
      .expect(201)
    expect(copy.body).toMatchObject({
      title: 'Ship it (bản sao)',
      status: 'TODO',
    })
    // Another user cannot copy it, and sees none of this log
    await http()
      .post(`${tasks}/${task.id}/duplicate`)
      .set('authorization', theirs)
      .expect(404)
    const none = await http()
      .get('/api/planner/activity')
      .set('authorization', theirs)
      .expect(200)
    expect((none.body as Page<Entry>).total).toBe(0)

    const log = await http()
      .get('/api/planner/activity')
      .set('authorization', mine)
      .expect(200)
    const entries = (log.body as Page<Entry>).items
    expect(entries.map((e) => e.action)).toEqual([
      'CREATED',
      'UPDATED',
      'CREATED',
    ])
    const update = entries[1]!
    expect(update.before).toEqual({ status: 'TODO', completedAt: null })

    // Undo the update: back to TODO with no done stamp; a second undo is a 409
    await http()
      .post(`/api/planner/activity/${update.id}/undo`)
      .set('authorization', mine)
      .expect(200)
    const back = await http()
      .get(`${tasks}/list`)
      .query({ keyword: 'Ship it' })
      .set('authorization', mine)
      .expect(200)
    expect(
      (back.body as Page<Task>).items.find((t) => t.id === task.id),
    ).toMatchObject({ status: 'TODO', completedAt: null })
    await http()
      .post(`/api/planner/activity/${update.id}/undo`)
      .set('authorization', mine)
      .expect(409)
    await http()
      .post(`/api/planner/activity/${update.id}/undo`)
      .set('authorization', theirs)
      .expect(404)

    // A deleted task comes back with its id
    await http()
      .delete(`${tasks}/${task.id}`)
      .set('authorization', mine)
      .expect(204)
    const after = await http()
      .get('/api/planner/activity')
      .set('authorization', mine)
      .expect(200)
    const deleted = (after.body as Page<Entry>).items[0]!
    expect(deleted.action).toBe('DELETED')
    // Two undos at once (a double click): one restores, the other is a 409
    const both = await Promise.all(
      [1, 2].map(() =>
        http()
          .post(`/api/planner/activity/${deleted.id}/undo`)
          .set('authorization', mine),
      ),
    )
    expect(both.map((r) => r.status).sort()).toEqual([200, 409])
    const restored = await http()
      .get(`${tasks}/list`)
      .query({ keyword: 'Ship it' })
      .set('authorization', mine)
      .expect(200)
    expect((restored.body as Page<Task>).items.map((t) => t.id)).toContain(
      task.id,
    )
  })

  it('shows today’s tasks in the agenda, done once they all are', async () => {
    const mine = await userToken()
    const agenda = async () =>
      (
        await http()
          .get('/api/planner/agenda')
          .set('authorization', mine)
          .expect(200)
      ).body as { key: string; title: string; done: boolean }[]
    expect(await agenda()).toEqual([])

    const created = await http()
      .post(tasks)
      .set('authorization', mine)
      .send({ title: 'Agenda', date: toDateKey(new Date()) })
      .expect(201)
    expect(await agenda()).toContainEqual(
      expect.objectContaining({
        key: 'planner:tasks',
        title: '1 việc hôm nay',
        done: false,
      }),
    )
    await http()
      .patch(`${tasks}/${(created.body as Task).id}`)
      .set('authorization', mine)
      .send({ status: 'DONE' })
      .expect(200)
    expect(await agenda()).toContainEqual(
      expect.objectContaining({ key: 'planner:tasks', done: true }),
    )
    await http().get('/api/planner/agenda').expect(401)
  })
})
