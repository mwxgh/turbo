import { randomUUID } from 'node:crypto'

import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { JobsService, QUEUES } from '@repo/agenda/jobs'
import type { PrismaService } from '@repo/db/nest'
import { type Queue, getQueueToken } from '@repo/infra/queue'
import { AccessTokens, hashPassword } from '@repo/nest-common/auth'

import { createApp } from './create-app'

const PASSWORD = 'correct horse battery'
const TOKEN_MODE = { 'x-auth-transport': 'token' }

describe('Admin (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  let admin: { id: string; token: string }
  let user: { id: string; token: string }
  const http = () => request(app.getHttpServer())

  async function signedIn(role: 'USER' | 'ADMIN' = 'USER') {
    const row = await prisma.user.create({
      data: { email: `admin-e2e-${randomUUID()}@test.local`, role },
    })
    const token = await app
      .get(AccessTokens)
      .sign({ id: row.id, sessionId: randomUUID(), role })
    return { id: row.id, token: `Bearer ${token}` }
  }

  /** A user with a password and a real session (login), to check the lock end to end. */
  async function withSession() {
    const email = `admin-e2e-${randomUUID()}@test.local`
    const row = await prisma.user.create({
      data: { email, passwordHash: await hashPassword(PASSWORD) },
    })
    const login = () =>
      http()
        .post('/api/auth/login')
        .set(TOKEN_MODE)
        .send({ login: email, password: PASSWORD })
    const res = await login().expect(200)
    return {
      id: row.id,
      login,
      accessToken: res.body.accessToken as string,
      refreshToken: res.body.refreshToken as string,
    }
  }

  const as = (who: { token: string }) => ({
    get: (path: string) =>
      http().get(`/api/admin${path}`).set('authorization', who.token),
    post: (path: string, body?: object) =>
      http()
        .post(`/api/admin${path}`)
        .set('authorization', who.token)
        .send(body),
    patch: (path: string, body?: object) =>
      http()
        .patch(`/api/admin${path}`)
        .set('authorization', who.token)
        .send(body),
    delete: (path: string) =>
      http().delete(`/api/admin${path}`).set('authorization', who.token),
  })

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
    admin = await signedIn('ADMIN')
    user = await signedIn()
  })

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { startsWith: 'admin-e2e-' } },
    })
    await app.close()
  })

  it('is for admins only', async () => {
    await http().get('/api/admin/dashboard').expect(401)
    for (const path of ['/dashboard', '/system', '/users', '/queues'])
      await as(user).get(path).expect(403)
  })

  describe('users', () => {
    it('lists accounts without password hashes, with active sessions', async () => {
      const target = await withSession()
      const res = await as(admin)
        .get(`/users?keyword=${encodeURIComponent('admin-e2e-')}&pageSize=100`)
        .expect(200)
      const row = (
        res.body.items as { id: string; activeSessions: number }[]
      ).find((item) => item.id === target.id)
      expect(row).toMatchObject({ activeSessions: 1 })
      expect(row).not.toHaveProperty('passwordHash')
    })

    it('changes a role, never the admin’s own', async () => {
      const target = await signedIn()
      await as(admin)
        .patch(`/users/${target.id}/role`, { role: 'ADMIN' })
        .expect(204)
      expect(
        await prisma.user.findUniqueOrThrow({ where: { id: target.id } }),
      ).toMatchObject({ role: 'ADMIN' })
      await as(admin)
        .patch(`/users/${admin.id}/role`, { role: 'USER' })
        .expect(400)
      await as(admin)
        .patch(`/users/${target.id}/role`, { role: 'OWNER' })
        .expect(400)
    })

    it('locks an account: sessions end now, sign-in is refused, unlock lets it back', async () => {
      const target = await withSession()
      const me = (token: string) =>
        http().get('/api/auth/me').set('authorization', `Bearer ${token}`)
      await me(target.accessToken).expect(200)

      const res = await as(admin)
        .post(`/users/${target.id}/disable`)
        .expect(200)
      expect(res.body).toEqual({ revoked: 1 })
      await me(target.accessToken).expect(401)
      await http()
        .post('/api/auth/refresh')
        .set(TOKEN_MODE)
        .send({ refreshToken: target.refreshToken })
        .expect(401)
      await target.login().expect(401)
      await as(admin).post(`/users/${admin.id}/disable`).expect(400)

      await as(admin).post(`/users/${target.id}/enable`).expect(204)
      await target.login().expect(200)
    })

    it('signs a user out everywhere', async () => {
      const target = await withSession()
      const res = await as(admin)
        .post(`/users/${target.id}/sessions/revoke`)
        .expect(200)
      expect(res.body).toEqual({ revoked: 1 })
      await http()
        .get('/api/auth/me')
        .set('authorization', `Bearer ${target.accessToken}`)
        .expect(401)
    })
  })

  describe('queues', () => {
    it('shows counts and jobs, removes a job', async () => {
      const queue = app.get<Queue>(getQueueToken(QUEUES.notifications), {
        strict: false,
      })
      await app.get(JobsService).add('notifications.broadcast', {
        title: 'admin-e2e',
        kind: 'ANNOUNCEMENT',
      })
      const job = (await queue.getJobs(['waiting'])).find(
        (j) => (j.data as { title?: string }).title === 'admin-e2e',
      )
      if (!job) throw new Error('job was not queued')

      const summary = await as(admin).get('/queues').expect(200)
      expect(summary.body).toContainEqual(
        expect.objectContaining({
          name: QUEUES.notifications,
          counts: expect.objectContaining({ waiting: expect.any(Number) }),
        }),
      )
      const jobs = await as(admin)
        .get(`/queues/${QUEUES.notifications}/jobs?state=waiting`)
        .expect(200)
      expect(jobs.body).toContainEqual(
        expect.objectContaining({
          id: job.id,
          name: 'notifications.broadcast',
        }),
      )
      await as(admin)
        .post(`/queues/${QUEUES.notifications}/jobs/${job.id}/retry`)
        .expect(400)
      await as(admin)
        .delete(`/queues/${QUEUES.notifications}/jobs/${job.id}`)
        .expect(204)
      expect(await queue.getJob(job.id ?? '')).toBeUndefined()
      await as(admin).get('/queues/nope/jobs').expect(404)
    })
  })

  describe('system', () => {
    it('reports this api as up and its checks', async () => {
      const res = await as(admin).get('/system').expect(200)
      expect(res.body.checks).toEqual({ database: 'up', redis: 'up' })
      expect(res.body.services).toContainEqual(
        expect.objectContaining({ service: 'api', up: true }),
      )
      expect(Array.isArray(res.body.schedule)).toBe(true)
    })

    it('aggregates the dashboard', async () => {
      const res = await as(admin).get('/dashboard').expect(200)
      expect(res.body).toMatchObject({
        users: { total: expect.any(Number), admins: expect.any(Number) },
        signups: expect.any(Array),
        queues: expect.any(Array),
        services: expect.any(Array),
      })
    })
  })
})
