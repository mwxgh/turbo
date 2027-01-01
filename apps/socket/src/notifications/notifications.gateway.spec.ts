import { describe, expect, it, vi } from 'vitest'

import { AccessTokens, RevokedSessions } from '@repo/nest-common/auth'

import { NotificationsGateway } from './notifications.gateway'

const gateway = () =>
  new NotificationsGateway(
    new AccessTokens('x'.repeat(32), 60),
    new RevokedSessions(
      { exists: () => Promise.resolve(0), set: () => Promise.resolve('OK') },
      60,
    ),
  )

describe('NotificationsGateway', () => {
  it('authenticates every handshake through the namespace middleware', () => {
    const use = vi.fn()
    gateway().afterInit({ use } as never)
    expect(use).toHaveBeenCalledWith(expect.any(Function))
  })

  it("joins a signed-in connection to its user's and its session's room", async () => {
    const join = vi.fn(() => Promise.resolve())
    await gateway().handleConnection({
      data: { user: { id: 'u1', sessionId: 's1', role: 'USER' } },
      join,
    } as never)
    expect(join).toHaveBeenCalledWith(['user:u1', 'session:s1'])
  })

  it('leaves a connection without a user alone', async () => {
    const join = vi.fn()
    await gateway().handleConnection({
      data: {},
      join,
    } as never)
    expect(join).not.toHaveBeenCalled()
  })
})
