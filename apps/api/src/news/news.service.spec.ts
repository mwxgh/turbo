import {
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PrismaService } from '@repo/db/nest'
import type { RedisCache } from '@repo/infra/redis'

import { NewsService, parseVnExpressRss, stripLiquid } from './news.service'

const devTo = {
  id: 7,
  title: 'Hello',
  description: 'Short',
  url: 'https://dev.to/a/hello',
  cover_image: null,
  tag_list: ['js', 'web'],
  reading_time_minutes: 3,
  public_reactions_count: 42,
  published_at: '2026-12-01T00:00:00Z',
  user: { name: 'A', username: 'a', profile_image_90: 'https://img/a' },
}

describe('NewsService', () => {
  const cache = {
    getOrSet: vi.fn((_key: string, _ttl: number, load: () => unknown) =>
      load(),
    ),
  }
  const prisma = {
    user: {
      findUnique: vi.fn(() => Promise.resolve({ newsTags: [] as string[] })),
      update: vi.fn(),
    },
  }
  const service = new NewsService(
    cache as unknown as RedisCache,
    prisma as unknown as PrismaService,
  )
  const userId = 'u1'
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const answer = (body: unknown, status = 200) =>
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(body), { status }),
    )

  it('maps the top articles and caches them', async () => {
    answer([devTo])
    await expect(service.list(userId)).resolves.toEqual([
      {
        id: 7,
        title: 'Hello',
        description: 'Short',
        url: 'https://dev.to/a/hello',
        coverImage: null,
        tags: ['js', 'web'],
        readingMinutes: 3,
        reactions: 42,
        publishedAt: '2026-12-01T00:00:00Z',
        author: { name: 'A', username: 'a', avatarUrl: 'https://img/a' },
      },
    ])
    expect(cache.getOrSet.mock.calls[0]?.[0]).toBe('news:dev-to:top:all')
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://dev.to/api/articles?top=7&per_page=12',
    )
  })

  it('filters by one of the user’s topics, cached per topic', async () => {
    answer([])
    await service.list(userId, 'ai')
    expect(cache.getOrSet.mock.calls[0]?.[0]).toBe('news:dev-to:top:ai')
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://dev.to/api/articles?top=7&per_page=12&tag=ai',
    )
  })

  it('refuses a tag that is not one of the user’s topics', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ newsTags: ['rust'] })
    await expect(service.list(userId, 'ai')).rejects.toBeInstanceOf(
      BadRequestException,
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('gives the defaults until the user picks topics', async () => {
    await expect(service.topics(userId)).resolves.toEqual([
      'ai',
      'blockchain',
      'cloud',
      'data',
      'devops',
    ])
    prisma.user.findUnique.mockResolvedValueOnce({ newsTags: ['rust'] })
    await expect(service.topics(userId)).resolves.toEqual(['rust'])
  })

  it('saves popular tags only', async () => {
    answer([{ name: 'rust' }, { name: 'react' }])
    await expect(service.setTopics(userId, ['rust', 'ai'])).resolves.toEqual([
      'rust',
      'ai',
    ])
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { newsTags: ['rust', 'ai'] },
    })
    answer([{ name: 'rust' }])
    await expect(service.setTopics(userId, ['madeup'])).rejects.toBeInstanceOf(
      BadRequestException,
    )
  })

  it('reads one article with its body and string tags', async () => {
    answer({ ...devTo, tag_list: 'js, web', body_markdown: '# Hi' })
    await expect(service.article(7)).resolves.toMatchObject({
      id: 7,
      tags: ['js', 'web'],
      bodyMarkdown: '# Hi',
    })
    expect(cache.getOrSet.mock.calls[0]?.[0]).toBe('news:dev-to:article:7')
  })

  it('answers 404 for a missing article and 502 when DEV.to fails', async () => {
    answer({}, 404)
    await expect(service.article(1)).rejects.toBeInstanceOf(NotFoundException)
    answer({}, 500)
    await expect(service.list(userId)).rejects.toBeInstanceOf(
      BadGatewayException,
    )
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'))
    await expect(service.list(userId)).rejects.toBeInstanceOf(
      BadGatewayException,
    )
  })

  it('reads one VnExpress feed, cached per feed for everyone', async () => {
    fetchMock.mockResolvedValueOnce(new Response(RSS))
    await expect(service.vnexpress('the-thao')).resolves.toHaveLength(1)
    expect(cache.getOrSet.mock.calls[0]?.[0]).toBe('news:vnexpress:the-thao')
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://vnexpress.net/rss/the-thao.rss',
    )
  })

  it('turns Liquid embeds into links and drops other tags', () => {
    expect(
      stripLiquid(
        'a {% embed https://x.dev/y %} b {% youtube abc %} c {%link https://z.dev %}',
      ),
    ).toBe('a <https://x.dev/y> b  c <https://z.dev>')
  })
})

const RSS = `<?xml version="1.0" encoding="UTF-8"?><rss><channel>
<item>
  <title>CEO Anthropic: &#39;AI&#39; &amp; tương lai</title>
  <description><![CDATA[<a href="https://vnexpress.net/ceo-anthropic-5155136.html"><img src="https://i1-vnexpress.vnecdn.net/a.jpg?w=1200&amp;h=0"></a></br>CEO Dario Amodei bày tỏ lo ngại.]]></description>
  <pubDate>Sat, 12 Dec 2026 07:00:00 +0700</pubDate>
  <link>https://vnexpress.net/ceo-anthropic-5155136.html</link>
</item>
<item><title>Not a story</title><link>https://example.com/x.html</link></item>
</channel></rss>`

describe('parseVnExpressRss', () => {
  it('keeps the title, summary, photo and link; skips foreign links', () => {
    expect(parseVnExpressRss(RSS)).toEqual([
      {
        id: 5155136,
        title: "CEO Anthropic: 'AI' & tương lai",
        summary: 'CEO Dario Amodei bày tỏ lo ngại.',
        url: 'https://vnexpress.net/ceo-anthropic-5155136.html',
        imageUrl: 'https://i1-vnexpress.vnecdn.net/a.jpg?w=1200&h=0',
        publishedAt: '2026-12-12T00:00:00.000Z',
      },
    ])
  })
})
