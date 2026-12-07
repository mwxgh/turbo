import { Test } from '@nestjs/testing'

import { describe, expect, it, vi } from 'vitest'

import { AGENDA_SOURCES } from './agenda'
import { AgendaService } from './agenda.service'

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
})
