'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'

import { useVirtualizer } from '@tanstack/react-virtual'

import { Button } from '@repo/ui/components/button'
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@repo/ui/components/card'
import { Input } from '@repo/ui/components/input'

import { type ChatMessage, acquireSocket, getSocket } from '@/lib/socket'

const ROOM = 'lobby'
const ROW_HEIGHT = 28

export function Chat() {
  const [connected, setConnected] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Only the visible rows are rendered, so long chats stay fast.
  // TanStack Virtual returns fresh functions each render, so React Compiler
  // must not memoize this component (it skips it automatically).
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => listRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
    // Updates are batched by React; flushSync during render only triggers warnings
    useFlushSync: false,
  })

  useEffect(() => {
    const { socket, release } = acquireSocket()

    const onConnect = () => {
      setConnected(true)
      socket.emitWithAck('room:join', { room: ROOM }).then(
        (res) => setError(res.ok ? null : res.errors.join(', ')),
        // ackTimeout (lib/socket.ts) elapsed
        () => setError('Could not join the room. Try again.'),
      )
    }
    const onDisconnect = () => setConnected(false)
    const onMessage = (message: ChatMessage) =>
      setMessages((prev) => [...prev, message])

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('chat:message', onMessage)
    // Already open (the bell holds it): join now, `connect` will not fire
    if (socket.connected) onConnect()

    return () => {
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('chat:message', onMessage)
      release()
    }
  }, [])

  // Follow the newest message
  useEffect(() => {
    if (messages.length) virtualizer.scrollToIndex(messages.length - 1)
  }, [messages.length, virtualizer])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    getSocket()
      .emitWithAck('chat:send', { room: ROOM, text })
      .then(
        (res) => {
          if (res.ok) {
            setText('')
            setError(null)
          } else {
            setError(res.errors.join(', '))
          }
        },
        // ackTimeout (lib/socket.ts) elapsed: server down or connection lost
        () => setError('The server did not answer. Try again.'),
      )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>#{ROOM}</CardTitle>
        <CardAction
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${
              connected ? 'bg-emerald-500' : 'bg-destructive'
            }`}
          />
          <span>{connected ? 'connected' : 'disconnected'}</span>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div
          ref={listRef}
          role="log"
          aria-label={`Messages in #${ROOM}`}
          className="relative h-60 overflow-y-auto rounded-lg border
            bg-muted/30"
        >
          {messages.length === 0 && (
            <p
              className="absolute inset-0 flex items-center justify-center
                text-sm text-muted-foreground"
            >
              No messages yet
            </p>
          )}
          <div
            className="relative w-full"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((item) => {
              const m = messages[item.index]!
              return (
                <div
                  key={m.id}
                  className="absolute inset-x-0 flex items-center gap-2 px-3
                    text-sm"
                  style={{
                    height: item.size,
                    transform: `translateY(${item.start}px)`,
                  }}
                >
                  <code className="shrink-0 text-xs text-muted-foreground">
                    {m.senderId.slice(0, 6)}
                  </code>
                  <span className="truncate">{m.text}</span>
                </div>
              )
            })}
          </div>
        </div>
        <form onSubmit={onSubmit} className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Message #${ROOM}`}
            aria-label={`Message #${ROOM}`}
            disabled={!connected}
          />
          <Button type="submit" disabled={!connected || !text.trim()}>
            Send
          </Button>
        </form>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
