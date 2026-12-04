import { type OnGatewayConnection, WebSocketGateway } from '@nestjs/websockets'

import type { Socket } from 'socket.io'

import type { AuthUser } from '@repo/nest-common/auth'
import {
  type ClientToServerEvents,
  SOCKET_NAMESPACE,
  type ServerToClientEvents,
  userRoom,
} from '@repo/socket-events'

import { env } from '../env'

type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents>

/**
 * Puts every connection in its user's room, where the api emits `notification:new` (Redis
 * emitter, ADR 0038). Connections are authenticated by the namespace middleware of
 * ChatGateway.afterInit, which sets `socket.data.user`.
 */
@WebSocketGateway({
  namespace: SOCKET_NAMESPACE,
  cors: { origin: env.corsOrigins, credentials: true },
})
export class NotificationsGateway implements OnGatewayConnection {
  async handleConnection(client: AppSocket) {
    const user = (client.data as { user?: AuthUser }).user
    if (user) await client.join(userRoom(user.id))
  }
}
