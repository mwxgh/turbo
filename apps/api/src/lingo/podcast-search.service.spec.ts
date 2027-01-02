import { describe, expect, it, vi } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import type { SearchIndex } from '@repo/infra/elasticsearch'

import { PodcastSearchService } from './podcast-search.service'

const hit = (slug: string, line: number) => ({
  slug,
  title: `Episode ${slug}`,
  series: 'As It Is',
  line,
  start: line * 2,
  text: `line ${line}`,
})

const indexMock = () => ({
  ensure: vi.fn().mockResolvedValue(false),
  upsert: vi.fn().mockResolvedValue(undefined),
  deleteWhere: vi.fn().mockResolvedValue(undefined),
  search: vi.fn().mockResolvedValue([]),
})

describe('PodcastSearchService', () => {
  it('groups line hits by episode in rank order, three lines each', async () => {
    const index = indexMock()
    index.search.mockResolvedValue([
      hit('b', 4),
      hit('a', 1),
      hit('b', 9),
      hit('b', 12),
      hit('b', 20),
    ])
    const service = new PodcastSearchService(
      {} as PrismaService,
      index as unknown as SearchIndex,
    )

    const result = await service.search('EN_BASIC', 'climate change')

    expect(result.map((e) => e.id)).toEqual(['b', 'a'])
    expect(result[0]!.matches.map((m) => m.line)).toEqual([4, 9, 12])
    const request = index.search.mock.calls[0]![1] as {
      query: { bool: { must: unknown; filter: unknown } }
    }
    expect(request.query.bool.must).toEqual({
      match: { text: { query: 'climate change', operator: 'and' } },
    })
    expect(request.query.bool.filter).toEqual([{ term: { exam: 'EN_BASIC' } }])
  })

  it('"quoted" searches the exact phrase', async () => {
    const index = indexMock()
    const service = new PodcastSearchService(
      {} as PrismaService,
      index as unknown as SearchIndex,
    )
    await service.search('EN_BASIC', '"climate change"')
    const request = index.search.mock.calls[0]![1] as {
      query: { bool: { must: unknown } }
    }
    expect(request.query.bool.must).toEqual({
      match_phrase: { text: 'climate change' },
    })
  })

  it('falls back to Postgres when Elasticsearch fails', async () => {
    const index = indexMock()
    index.search.mockRejectedValue(new Error('cluster down'))
    const $queryRaw = vi.fn().mockResolvedValue([hit('a', 0)])
    const service = new PodcastSearchService(
      { $queryRaw } as unknown as PrismaService,
      index as unknown as SearchIndex,
    )
    expect(await service.search('EN_BASIC', 'climate')).toEqual([
      expect.objectContaining({ id: 'a' }),
    ])
  })

  it('indexes one document per line, replacing each episode, then drops removed ones', async () => {
    const index = indexMock()
    const findMany = vi
      .fn()
      .mockResolvedValueOnce([
        {
          id: 'p1',
          slug: 'a',
          exam: 'EN_BASIC',
          title: 'A',
          series: 'S',
          lines: [
            { start: 0, end: 1, text: 'Hello.' },
            { start: 1, end: 2, text: 'Bye.' },
          ],
        },
      ])
      .mockResolvedValueOnce([])
    const service = new PodcastSearchService(
      { lingoPodcast: { findMany } } as unknown as PrismaService,
      index as unknown as SearchIndex,
    )

    await service.reindexAll()

    expect(index.deleteWhere.mock.calls[0]![1]).toEqual({
      terms: { podcastId: ['p1'] },
    })
    expect(index.upsert.mock.calls[0]![1]).toEqual([
      expect.objectContaining({
        id: 'p1:0',
        podcastId: 'p1',
        line: 0,
        text: 'Hello.',
      }),
      expect.objectContaining({ id: 'p1:1', line: 1, start: 1, text: 'Bye.' }),
    ])
    expect(index.deleteWhere.mock.calls[1]![1]).toEqual({
      bool: { must_not: { terms: { podcastId: ['p1'] } } },
    })
  })

  it('never throws when the index fails', async () => {
    const index = indexMock()
    index.ensure.mockRejectedValue(new Error('cluster down'))
    const service = new PodcastSearchService(
      {} as PrismaService,
      index as unknown as SearchIndex,
    )
    await expect(service.reindexAll()).resolves.toBeUndefined()
  })
})
