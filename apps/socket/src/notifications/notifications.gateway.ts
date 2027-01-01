import { Inject } from '@nestjs/common'
import {
  type OnGatewayConnection,
  type OnGatewayInit,
  WebSocketGateway,
} from '@nestjs/websockets'

import type { Server, Socket } from 'socket.io'

import {
  AccessTokens,
  type AuthUser,
  RevokedSessions,
} from '@repo/nest-common/auth'
import { socketAuth } from '@repo/nest-common/auth/nest'
import {
  type ClientToServerEvents,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  sessionRoom,
  userRoom,
} from '@repo/socket-events'

import { env } from '../env'

type AppServer = Server<ClientToServerEvents, ServerToClientEvents>
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>

/**
 * Puts every connection in its user's room, where the api emits `notification:new` (Redis
 * emitter, ADR 0038).
 */
@WebSocketGateway({
  namespace: SOCKET_NAMESPACE,
  cors: { origin: env.corsOrigins, credentials: true },
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection
{
  constructor(
    @Inject(AccessTokens) private readonly tokens: AccessTokens,
    @Inject(RevokedSessions) private readonly revoked: RevokedSessions,
  ) {}

  /** Only signed-in users connect: the handshake carries the access token (cookie or `auth.token`); sets `socket.data.user`. */
  afterInit(server: AppServer) {
    server.use(socketAuth(this.tokens, this.revoked, env.authCookies.access))
  }

  async handleConnection(client: AppSocket) {
    const user = (client.data as { user?: AuthUser }).user
    if (user)
      await client.join([userRoom(user.id), sessionRoom(user.sessionId)])
  }
}
