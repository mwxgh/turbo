/**
 * Socket.IO contract shared by the gateway (apps/socket) and clients (apps/web).
 * Change an event here and both sides fail type-checking until they follow.
 */

export const SOCKET_NAMESPACE = '/events'

/** A notification as the bell shows it (a `Notification` row of @repo/db, dates as ISO strings). */
export interface NotificationPayload {
  id: string
  kind:
    | 'STUDY_REMINDER'
    | 'PLANNER_REMINDER'
    | 'JOB_DONE'
    | 'JOB_FAILED'
    | 'CONTENT_PUBLISHED'
    | 'ANNOUNCEMENT'
  title: string
  body: string
  href: string | null
  readAt: string | null
  createdAt: string
}

/**
 * Room of one user's sockets: the gateway joins every connection to it, the api emits a user's
 * notifications to it (through Redis, `@repo/infra/redis/socket-io`).
 */
export const userRoom = (userId: string) => `user:${userId}`

/** Room of one session's sockets: logout closes them without touching the user's other devices. */
export const sessionRoom = (sessionId: string) => `session:${sessionId}`

/** Events the server emits to clients. */
export interface ServerToClientEvents {
  'notification:new': (notification: NotificationPayload) => void
}

/**
 * Events clients emit to the server: none yet (the server only pushes). Add one with its ack type
 * (`(input, ack: (res: { ok: true; data: T } | { ok: false; errors: string[] }) => void) => void`).
 */
export type ClientToServerEvents = Record<never, never>
