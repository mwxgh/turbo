import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { RedisCache } from '@repo/infra/redis'
import { DEFAULT_NEWS_TAGS, type VnExpressCategory } from '@repo/utils'

const DEV_TO = 'https://dev.to/api'
/** VnExpress RSS feeds: title, summary, photo, link; no full text */
const VNEXPRESS_RSS = 'https://vnexpress.net/rss'
const VNEXPRESS_ITEMS = 12
const TIMEOUT_MS = 5_000
const LIST_TTL_SECONDS = 30 * 60
const ARTICLE_TTL_SECONDS = 6 * 60 * 60
const TAGS_TTL_SECONDS = 24 * 60 * 60
/** Popular tags offered in the picker */
const POPULAR_TAGS = 100

/** The fields of a DEV.to article (Forem API v1) the app reads. */
interface DevToArticle {
  id: number
  title: string
  description: string
  url: string
  cover_image: string | null
  tag_list: string[] | string
  reading_time_minutes: number
  public_reactions_count: number
  published_at: string
  user: { name: string; username: string; profile_image_90: string }
  body_markdown?: string
}

export interface NewsArticle {
  id: number
  title: string
  description: string
  url: string
  coverImage: string | null
  tags: string[]
  readingMinutes: number
  reactions: number
  publishedAt: string
  author: { name: string; username: string; avatarUrl: string }
}

export interface NewsArticleDetail extends NewsArticle {
  bodyMarkdown: string
}

/** A VnExpress story: the RSS item only; the full text stays on vnexpress.net. */
export interface VnExpressArticle {
  id: number
  title: string
  summary: string
  url: string
  imageUrl: string | null
  publishedAt: string
}

const decodeEntities = (text: string) =>
  text
    .replace(/&#(\d+);/g, (_, code: string) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

/** One tag's text in an RSS item: CDATA or entity-encoded. */
const field = (item: string, tag: string) => {
  const raw = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(item)?.[1] ?? ''
  const cdata = /^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/.exec(raw)
  return cdata ? cdata[1]! : decodeEntities(raw)
}

/**
 * VnExpress RSS → stories. shortcut: regexes over their fixed RSS layout, not an XML parser;
 * switch to one (fast-xml-parser) if more feeds or a layout change come.
 */
export function parseVnExpressRss(xml: string): VnExpressArticle[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const url = field(item!, 'link').trim()
    const id = Number(/-(\d+)\.html$/.exec(url)?.[1])
    if (!url.startsWith('https://vnexpress.net/') || !id) return []
    // The description is HTML: a linked photo, then the summary
    const description = field(item!, 'description')
    const imageUrl =
      /<img[^>]+src="(https:[^"]+)"/.exec(description)?.[1] ?? null
    const published = new Date(field(item!, 'pubDate'))
    return [
      {
        id,
        title: field(item!, 'title').trim(),
        summary: decodeEntities(description.replace(/<[^>]*>/g, ' '))
          .replace(/\s+/g, ' ')
          .trim(),
        url,
        imageUrl: imageUrl && decodeEntities(imageUrl),
        publishedAt: Number.isNaN(published.getTime())
          ? ''
          : published.toISOString(),
      },
    ]
  })
}

/**
 * DEV.to's Liquid tags (`{% embed url %}`, `{% youtube id %}` …) are not Markdown: an embed or
 * link becomes its URL, anything else is dropped.
 */
export const stripLiquid = (markdown: string) =>
  markdown
    .replace(/\{%\s*(?:embed|link)\s+(\S+)\s*%\}/g, '<$1>')
    .replace(/\{%[^%]*%\}/g, '')

const toArticle = (a: DevToArticle): NewsArticle => ({
  id: a.id,
  title: a.title,
  description: a.description,
  url: a.url,
  coverImage: a.cover_image,
  // The list answers an array, a single article a comma-separated string
  tags: Array.isArray(a.tag_list)
    ? a.tag_list
    : a.tag_list
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
  readingMinutes: a.reading_time_minutes,
  reactions: a.public_reactions_count,
  publishedAt: a.published_at,
  author: {
    name: a.user.name,
    username: a.user.username,
    avatarUrl: a.user.profile_image_90,
  },
})

/** Tech news for the launcher: DEV.to's top articles, cached in Redis (shared by all users). */
@Injectable()
export class NewsService {
  private readonly logger = new Logger(NewsService.name)

  constructor(
    private readonly cache: RedisCache,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * The week's top articles, of all topics or of one of the user's: the cache holds a feed
   * per tag, so a tag nobody picked cannot fill it.
   */
  async list(userId: string, tag?: string): Promise<NewsArticle[]> {
    if (tag && !(await this.topics(userId)).includes(tag))
      throw new BadRequestException(`"${tag}" is not one of your topics`)
    const params = new URLSearchParams({ top: '7', per_page: '12' })
    if (tag) params.set('tag', tag)
    return this.cache.getOrSet(
      `news:dev-to:top:${tag ?? 'all'}`,
      LIST_TTL_SECONDS,
      async () =>
        (await this.get<DevToArticle[]>(`/articles?${params.toString()}`)).map(
          toArticle,
        ),
    )
  }

  /** DEV.to's most used tags, offered in the topic picker. */
  popularTags(): Promise<string[]> {
    return this.cache.getOrSet('news:dev-to:tags', TAGS_TTL_SECONDS, async () =>
      (
        await this.get<{ name: string }[]>(`/tags?per_page=${POPULAR_TAGS}`)
      ).map((tag) => tag.name),
    )
  }

  /** The user's topics (tab order), or the defaults before they pick any. */
  async topics(userId: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { newsTags: true },
    })
    return user?.newsTags.length ? user.newsTags : [...DEFAULT_NEWS_TAGS]
  }

  /** Saves the user's topics: popular DEV.to tags or defaults only; `[]` resets to the defaults. */
  async setTopics(userId: string, tags: string[]): Promise<string[]> {
    const allowed = new Set<string>([
      ...DEFAULT_NEWS_TAGS,
      ...(await this.popularTags()),
    ])
    const unknown = tags.filter((tag) => !allowed.has(tag))
    if (unknown.length)
      throw new BadRequestException(`Unknown topics: ${unknown.join(', ')}`)
    await this.prisma.user.update({
      where: { id: userId },
      data: { newsTags: tags },
    })
    return tags.length ? tags : [...DEFAULT_NEWS_TAGS]
  }

  /** One VnExpress feed's latest stories (Vietnamese), cached per feed for all users. */
  vnexpress(category: VnExpressCategory): Promise<VnExpressArticle[]> {
    return this.cache.getOrSet(
      `news:vnexpress:${category}`,
      LIST_TTL_SECONDS,
      async () =>
        parseVnExpressRss(
          await (
            await this.request(
              `${VNEXPRESS_RSS}/${category}.rss`,
              'application/rss+xml',
            )
          ).text(),
        ).slice(0, VNEXPRESS_ITEMS),
    )
  }

  /** One article with its Markdown body, read inside the app. */
  article(id: number): Promise<NewsArticleDetail> {
    return this.cache.getOrSet(
      `news:dev-to:article:${id}`,
      ARTICLE_TTL_SECONDS,
      async () => {
        const a = await this.get<DevToArticle>(`/articles/${id}`)
        return {
          ...toArticle(a),
          bodyMarkdown: stripLiquid(a.body_markdown ?? ''),
        }
      },
    )
  }

  private async get<T>(path: string): Promise<T> {
    return (await (await this.request(`${DEV_TO}${path}`)).json()) as T
  }

  private async request(url: string, accept = 'application/json') {
    let res: Response
    try {
      res = await fetch(url, {
        headers: { accept, 'user-agent': 'news-client' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (error) {
      this.logger.warn(`${url} failed: ${String(error)}`)
      throw new BadGatewayException('News source unreachable')
    }
    if (res.status === 404) throw new NotFoundException('Article not found')
    if (!res.ok) {
      this.logger.warn(`${url} answered ${res.status}`)
      throw new BadGatewayException('News source failed')
    }
    return res
  }
}
