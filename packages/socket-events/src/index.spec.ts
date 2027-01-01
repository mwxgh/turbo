import { describe, expect, expectTypeOf, it } from 'vitest'

import {
  type ClientToServerEvents,
  type NotificationPayload,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  sessionRoom,
  userRoom,
} from './index.js'

describe('socket contract', () => {
  it('uses the /events namespace', () => {
    expect(SOCKET_NAMESPACE).toBe('/events')
  })

  it('names one room per user', () => {
    expect(userRoom('u1')).toBe('user:u1')
  })

  it('names one room per session', () => {
    expect(sessionRoom('s1')).toBe('session:s1')
  })

  // Compile-time checks (enforced by `check-types`): renaming an event or
  // changing a payload here breaks both the gateway and the web client.
  it('declares the event signatures', () => {
    expectTypeOf<keyof ClientToServerEvents>().toEqualTypeOf<never>()
    expectTypeOf<
      keyof ServerToClientEvents
    >().toEqualTypeOf<'notification:new'>()
    expectTypeOf<
      Parameters<ServerToClientEvents['notification:new']>[0]
    >().toEqualTypeOf<NotificationPayload>()
  })
})
