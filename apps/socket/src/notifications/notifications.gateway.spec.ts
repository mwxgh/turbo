import { describe, expect, it, vi } from 'vitest'

import { NotificationsGateway } from './notifications.gateway'

describe('NotificationsGateway', () => {
  it("joins a signed-in connection to its user's room", async () => {
    const join = vi.fn(() => Promise.resolve())
    await new NotificationsGateway().handleConnection({
      data: { user: { id: 'u1', sessionId: 's1', role: 'USER' } },
      join,
    } as never)
    expect(join).toHaveBeenCalledWith('user:u1')
  })

  it('leaves a connection without a user alone', async () => {
    const join = vi.fn()
    await new NotificationsGateway().handleConnection({
      data: {},
      join,
    } as never)
    expect(join).not.toHaveBeenCalled()
  })
})
