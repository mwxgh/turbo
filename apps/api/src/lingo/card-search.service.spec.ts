import { describe, expect, it, vi } from 'vitest'

import type { PrismaService } from '@repo/db/nest'

import { CardSearchService, fold } from './card-search.service'

describe('fold', () => {
  it('lowercases, drops Vietnamese accents and collapses spaces', () => {
    expect(fold('  Hợp   ĐỒNG ')).toBe('hop dong')
    expect(fold('Trách nhiệm')).toBe('trach nhiem')
  })
})

describe('CardSearchService', () => {
  const service = (rows: unknown[]) => {
    const $queryRaw = vi.fn().mockResolvedValue(rows)
    return {
      $queryRaw,
      search: new CardSearchService({ $queryRaw } as unknown as PrismaService),
    }
  }

  it('returns hits without their score, searching the folded text', async () => {
    const { $queryRaw, search } = service([
      { id: '1', term: 'contract', score: 100, deckTitle: 'Bài 01' },
    ])
    const result = await search.search('u1', 'Hợp Đồng', 'TOEIC_LR')
    expect(result.items).toEqual([
      { id: '1', term: 'contract', deckTitle: 'Bài 01' },
    ])
    const values = ($queryRaw.mock.calls[0]![0] as { values: unknown[] }).values
    expect(values).toContain('hop dong')
    expect(values).toContain('u1')
    expect(values).toContain('TOEIC_LR')
  })

  it('escapes LIKE wildcards and skips an empty query', async () => {
    const { $queryRaw, search } = service([])
    await search.search('u1', '50%_off')
    expect(
      ($queryRaw.mock.calls[0]![0] as { values: unknown[] }).values,
    ).toContain('50\\%\\_off%')
    expect((await search.search('u1', '   ')).items).toEqual([])
    expect($queryRaw).toHaveBeenCalledTimes(1)
  })
})
