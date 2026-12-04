/**
 * Socket.IO contract shared by the gateway (apps/socket) and clients (apps/web).
 * Change an event here and both sides fail type-checking until they follow.
 */

export const SOCKET_NAMESPACE = '/events'

export interface ChatMessage {
  id: string
  room: string
  text: string
  senderId: string
  sentAt: string
}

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

/** Ack payload returned by every client → server event. */
export type Ack<T = undefined> =
  { ok: true; data: T } | { ok: false; errors: string[] }

/** Events the server emits to clients. */
export interface ServerToClientEvents {
  'chat:message': (message: ChatMessage) => void
  'room:joined': (payload: { room: string; socketId: string }) => void
  'notification:new': (notification: NotificationPayload) => void
}

/** Events clients emit to the server. */
export interface ClientToServerEvents {
  'room:join': (input: { room: string }, ack: (res: Ack) => void) => void
  'chat:send': (
    input: { room: string; text: string },
    ack: (res: Ack<ChatMessage>) => void,
  ) => void
}
