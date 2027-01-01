import type { INestApplication } from '@nestjs/common'

import request from 'supertest'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import { SOCKET_EMITTER } from '@repo/agenda/notifications'
import type { PrismaService } from '@repo/db/nest'
import type { SocketEmitter } from '@repo/infra/redis/socket-emitter'
import { parseCookies } from '@repo/nest-common/auth'
import { sessionRoom, userRoom } from '@repo/socket-events'

import { env } from '../src/env'
import { FilesService } from '../src/files/files.service'
import { createApp } from './create-app'

const PASSWORD = 'correct horse battery'
const TOKEN_MODE = { 'x-auth-transport': 'token' }
/** Cookie names of the env the test app runs in (`dev_access_token`…). */
const COOKIES = env.authCookies

/** `name=value` of every Set-Cookie header, plus the raw attributes. */
function setCookies(res: request.Response) {
  const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
  const cookies = parseCookies(raw.map((c) => c.split(';')[0]).join('; '))
  return { cookies, raw, header: raw.map((c) => c.split(';')[0]).join('; ') }
}

describe('Auth (e2e)', () => {
  let app: INestApplication
  let prisma: PrismaService
  const http = () => request(app.getHttpServer())

  const register = (email = 'jane@example.com', username = 'jane') =>
    http()
      .post('/api/auth/register')
      .set(TOKEN_MODE)
      .send({ email, username, name: 'Jane', password: PASSWORD })
      .expect(201)

  beforeAll(async () => {
    ;({ app, prisma } = await createApp())
  })

  afterAll(async () => {
    await prisma.user.deleteMany()
    await app.close()
  })

  beforeEach(async () => {
    await prisma.user.deleteMany() // sessions cascade
  })

  it('keeps every route closed without a token, except @Public() ones', async () => {
    await http().get('/api/auth/me').expect(401)
    await http().get('/api/health/live').expect(200)
    await http()
      .get('/api/auth/me')
      .set('authorization', 'Bearer forged.token.value')
      .expect(401)
  })

  it('registers and signs in with cookies (browsers)', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ email: 'Jane@Example.com', password: PASSWORD })
      .expect(201)
    expect(res.body).toMatchObject({
      user: { email: 'jane@example.com', role: 'USER' },
      expiresIn: 900,
    })
    expect(res.body.user).not.toHaveProperty('passwordHash')
    expect(res.body).not.toHaveProperty('accessToken')

    const { cookies, raw, header } = setCookies(res)
    expect(Object.keys(cookies).sort()).toEqual([
      COOKIES.access,
      COOKIES.refresh,
    ])
    for (const cookie of raw) expect(cookie).toMatch(/HttpOnly.*SameSite=Lax/i)
    // The access cookie ends 30 s before the 900 s token, so proxy.ts refreshes in time
    expect(raw.find((c) => c.startsWith(`${COOKIES.access}=`))).toMatch(
      /Max-Age=870;/,
    )

    const me = await http()
      .get('/api/auth/me')
      .set('cookie', header)
      .expect(200)
    expect(me.body).toMatchObject({ email: 'jane@example.com' })
  })

  it('signs in with email or username and returns tokens to native clients', async () => {
    await register()
    for (const login of ['jane@example.com', 'JANE']) {
      const res = await http()
        .post('/api/auth/login')
        .set(TOKEN_MODE)
        .send({ login, password: PASSWORD })
        .expect(200)
      expect(res.body).toMatchObject({
        user: { username: 'jane' },
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      })
      expect(res.headers['set-cookie']).toBeUndefined()
      await http()
        .get('/api/auth/me')
        .set('authorization', `Bearer ${res.body.accessToken}`)
        .expect(200)
    }
  })

  it('refuses wrong passwords, unknown and disabled accounts alike', async () => {
    await register()
    const login = (body: object) =>
      http().post('/api/auth/login').send(body).expect(401)
    await login({ login: 'jane', password: 'wrong password' })
    await login({ login: 'nobody', password: PASSWORD })
    await prisma.user.updateMany({ data: { disabledAt: new Date() } })
    await login({ login: 'jane', password: PASSWORD })
  })

  it('rejects a duplicate email with 409', async () => {
    await register()
    await http()
      .post('/api/auth/register')
      .send({ email: 'jane@example.com', password: PASSWORD })
      .expect(409)
  })

  const me = (accessToken: string) =>
    http().get('/api/auth/me').set('authorization', `Bearer ${accessToken}`)

  it('rotates the refresh token, tolerates a concurrent reuse, revokes on theft', async () => {
    const { body } = await register()
    const refresh = (refreshToken: string) =>
      http().post('/api/auth/refresh').set(TOKEN_MODE).send({ refreshToken })

    const first = await refresh(body.refreshToken).expect(200)
    expect(first.body.refreshToken).not.toBe(body.refreshToken)
    // Another tab refreshing with the same (just replaced) token: still fine
    const second = await refresh(body.refreshToken).expect(200)

    // Long after the rotation, the old token is a stolen copy: the session ends
    await prisma.session.updateMany({
      data: { rotatedAt: new Date(Date.now() - 3_600_000) },
    })
    await me(second.body.accessToken).expect(200)
    await refresh(first.body.refreshToken).expect(401)
    await refresh(second.body.refreshToken).expect(401)
    // Access tokens of the ended session stop working before they expire
    await me(second.body.accessToken).expect(401)
  })

  it('keeps the token of the winning refresh valid when a concurrent one also rotates', async () => {
    const { body } = await register()
    const refresh = (refreshToken: string) =>
      http().post('/api/auth/refresh').set(TOKEN_MODE).send({ refreshToken })

    const first = await refresh(body.refreshToken).expect(200)
    await refresh(body.refreshToken).expect(200)
    // The browser may keep the first response's cookie: it must still refresh
    await refresh(first.body.refreshToken).expect(200)
  })

  it('gives up after losing the rotation race twice', async () => {
    const { body } = await register()
    const lost = vi
      .spyOn(prisma.session, 'updateMany')
      .mockResolvedValue({ count: 0 })
    await http()
      .post('/api/auth/refresh')
      .set(TOKEN_MODE)
      .send({ refreshToken: body.refreshToken })
      .expect(401)
    expect(lost).toHaveBeenCalledTimes(2)
    lost.mockRestore()
  })

  it('refreshes from the cookie and logs out (session revoked, cookies cleared)', async () => {
    await register()
    const res = await http()
      .post('/api/auth/login')
      .send({ login: 'jane@example.com', password: PASSWORD })
      .expect(200)
    const login = setCookies(res)

    const refreshed = await http()
      .post('/api/auth/refresh')
      .set('cookie', login.header)
      .expect(200)
    const cookies = setCookies(refreshed)
    expect(cookies.cookies[COOKIES.refresh]).not.toBe(
      login.cookies[COOKIES.refresh],
    )

    await http().get('/api/auth/me').set('cookie', cookies.header).expect(200)
    const disconnectSockets = vi.fn()
    const inRoom = vi.fn(() => ({ disconnectSockets }))
    vi.spyOn(app.get<SocketEmitter>(SOCKET_EMITTER), 'of').mockReturnValue({
      in: inRoom,
    } as never)
    const out = await http()
      .post('/api/auth/logout')
      .set('cookie', cookies.header)
      .expect(204)
    // Sockets of this session close too (other devices stay connected)
    const [sessionId] = decodeURIComponent(
      cookies.cookies[COOKIES.refresh]!,
    ).split('.')
    expect(inRoom).toHaveBeenCalledWith(sessionRoom(sessionId!))
    expect(disconnectSockets).toHaveBeenCalledWith(true)
    expect(setCookies(out).raw.join()).toMatch(
      new RegExp(`${COOKIES.access}=;.*Expires=Thu, 01 Jan 1970`),
    )
    await http()
      .post('/api/auth/refresh')
      .set('cookie', cookies.header)
      .expect(401)
    // The access cookie the browser may still send is refused at once
    await http().get('/api/auth/me').set('cookie', cookies.header).expect(401)
  })

  it('does not end a session from its id alone', async () => {
    const { body } = await register()
    const [sessionId] = (body.refreshToken as string).split('.')
    await http()
      .post('/api/auth/logout')
      .set(TOKEN_MODE)
      .send({ refreshToken: `${sessionId}.${'x'.repeat(43)}` })
      .expect(204)
    await me(body.accessToken).expect(200)
  })

  it('changes the password and signs out the other devices', async () => {
    const phone = (await register()).body
    const laptop = (
      await http()
        .post('/api/auth/login')
        .set(TOKEN_MODE)
        .send({ login: 'jane', password: PASSWORD })
    ).body

    await http()
      .post('/api/auth/password')
      .set('authorization', `Bearer ${laptop.accessToken}`)
      .send({ currentPassword: 'wrong', newPassword: 'new password 123' })
      .expect(400)
    const disconnectSockets = vi.fn()
    const inRoom = vi.fn(() => ({ disconnectSockets }))
    vi.spyOn(app.get<SocketEmitter>(SOCKET_EMITTER), 'of').mockReturnValue({
      in: inRoom,
    } as never)
    await http()
      .post('/api/auth/password')
      .set('authorization', `Bearer ${laptop.accessToken}`)
      .send({ currentPassword: PASSWORD, newPassword: 'new password 123' })
      .expect(204)
    // Open sockets of the account are closed (they authenticate only on connect)
    expect(inRoom).toHaveBeenCalledWith(userRoom(laptop.user.id as string))
    expect(disconnectSockets).toHaveBeenCalledWith(true)

    const refresh = (refreshToken: string) =>
      http().post('/api/auth/refresh').set(TOKEN_MODE).send({ refreshToken })
    await refresh(phone.refreshToken).expect(401)
    await me(phone.accessToken).expect(401)
    await me(laptop.accessToken).expect(200)
    await refresh(laptop.refreshToken).expect(200)
    await http()
      .post('/api/auth/login')
      .send({ login: 'jane', password: 'new password 123' })
      .expect(200)
  })

  it('sets a profile photo from its own upload, and clears it', async () => {
    const { accessToken, user } = (await register()).body
    const auth = { authorization: `Bearer ${accessToken}` }
    const remove = vi
      .spyOn(app.get(FilesService), 'remove')
      .mockResolvedValue(undefined)

    await http()
      .post('/api/auth/me/avatar/uploads')
      .set(auth)
      .send({ fileName: 'x.svg', contentType: 'image/svg+xml', size: 100 })
      .expect(400)
    const { body: upload } = await http()
      .post('/api/auth/me/avatar/uploads')
      .set(auth)
      .send({ fileName: 'me.png', contentType: 'image/png', size: 100 })
      .expect(201)
    expect(upload.key).toMatch(new RegExp(`^avatars/${user.id}/`))

    // Another user's (or any other) object is refused
    await http()
      .put('/api/auth/me/avatar')
      .set(auth)
      .send({ key: 'avatars/someone-else/x/me.png' })
      .expect(400)
    const { body: set } = await http()
      .put('/api/auth/me/avatar')
      .set(auth)
      .send({ key: upload.key })
      .expect(200)
    expect(set).toMatchObject({ avatarKey: upload.key })
    expect(set.avatarUrl).toContain(upload.key)
    expect(set).not.toHaveProperty('passwordHash')
    expect((await me(accessToken).expect(200)).body.avatarUrl).toContain(
      upload.key,
    )

    const { body: cleared } = await http()
      .delete('/api/auth/me/avatar')
      .set(auth)
      .expect(200)
    expect(cleared).toMatchObject({ avatarKey: null, avatarUrl: null })
    expect(remove).toHaveBeenCalledWith(upload.key)
  })

  it('renames the user and changes the username, refusing a taken one', async () => {
    await register('taken@example.com', 'taken')
    const { accessToken } = (await register()).body
    const patch = (body: object) =>
      http()
        .patch('/api/auth/me')
        .set('authorization', `Bearer ${accessToken}`)
        .send(body)

    const { body } = await patch({
      name: ' Jane D ',
      username: 'Jane.New',
    }).expect(200)
    expect(body).toMatchObject({ name: 'Jane D', username: 'jane.new' })
    expect(body).not.toHaveProperty('passwordHash')

    await patch({ username: 'taken' }).expect(409)
    await patch({ username: 'no spaces' }).expect(400)
    await patch({ username: 'me@x' }).expect(400)
    // '' removes the name; the username is kept when not sent
    const { body: cleared } = await patch({ name: '' }).expect(200)
    expect(cleared).toMatchObject({ name: null, username: 'jane.new' })

    await http()
      .post('/api/auth/login')
      .send({ login: 'jane.new', password: PASSWORD })
      .expect(200)
  })
})
