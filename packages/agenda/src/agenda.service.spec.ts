import { Test } from '@nestjs/testing'

import { describe, expect, it, vi } from 'vitest'

import { AGENDA_SOURCES } from './agenda.js'
import { AgendaService } from './agenda.service.js'

describe('AgendaService', () => {
  it('lists every source’s day in order and every user once', async () => {
    const source = (key: string, users: string[]) => ({
      users: vi.fn(() => Promise.resolve(users)),
      today: vi.fn(() =>
        Promise.resolve([
          {
            app: 'planner' as const,
            key,
            title: key,
            short: key,
            href: '/',
            done: false,
          },
        ]),
      ),
    })
    const sources = [source('a', ['u1', 'u2']), source('b', ['u2', 'u3'])]
    const moduleRef = await Test.createTestingModule({
      providers: [
        AgendaService,
        { provide: AGENDA_SOURCES, useValue: sources },
      ],
    }).compile()
    const agenda = moduleRef.get(AgendaService)
    const now = new Date()

    const items = await agenda.today('u1', now)
    expect(items.map((i) => i.key)).toEqual(['a', 'b'])
    expect(sources[1]!.today).toHaveBeenCalledWith('u1', now)
    await expect(agenda.users(now)).resolves.toEqual(['u1', 'u2', 'u3'])
  })

  it('leaves out a failing app instead of failing the whole day', async () => {
    const ok = {
      users: vi.fn(() => Promise.resolve(['u1'])),
      today: vi.fn(() =>
        Promise.resolve([
          {
            app: 'planner' as const,
            key: 'planner:tasks',
            title: '1 việc hôm nay',
            short: '1 việc',
            href: '/planner',
            done: false,
          },
        ]),
      ),
    }
    const broken = {
      users: vi.fn(() => Promise.reject(new Error('down'))),
      today: vi.fn(() => Promise.reject(new Error('down'))),
    }
    const moduleRef = await Test.createTestingModule({
      providers: [
        AgendaService,
        { provide: AGENDA_SOURCES, useValue: [ok, broken] },
      ],
    }).compile()
    const agenda = moduleRef.get(AgendaService)
    const items = await agenda.today('u1')
    expect(items.map((i) => i.key)).toEqual(['planner:tasks'])
    await expect(agenda.users()).resolves.toEqual(['u1'])
  })

  it('fails instead of answering "nobody" when every app failed', async () => {
    const broken = {
      users: vi.fn(() => Promise.reject(new Error('db down'))),
      today: vi.fn(() => Promise.reject(new Error('db down'))),
    }
    const moduleRef = await Test.createTestingModule({
      providers: [
        AgendaService,
        { provide: AGENDA_SOURCES, useValue: [broken, broken] },
      ],
    }).compile()
    await expect(moduleRef.get(AgendaService).users()).rejects.toThrow(
      'db down',
    )
  })
})
