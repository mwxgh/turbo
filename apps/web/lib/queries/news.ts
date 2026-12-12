import { queryOptions } from '@tanstack/react-query'
import { parseAsInteger, parseAsString } from 'nuqs/server'

import { DEFAULT_VNEXPRESS_CATEGORY, type VnExpressCategory } from '@repo/utils'

import { apiFetch } from '@/lib/api'

/** A DEV.to article as `GET /api/news` answers it. */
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

/**
 * Home page URL state: `?tag=` one of the user's topics (none = all; the api checks it),
 * `?article=` the article open in the reader (pushed, so Back closes it).
 */
export const newsParsers = {
  tag: parseAsString,
  article: parseAsInteger.withOptions({ history: 'push' }),
}

export const newsKeys = {
  all: ['news'] as const,
  list: (tag: string | null) =>
    [...newsKeys.all, 'list', tag ?? 'all'] as const,
  /** The user's topics: invalidate after saving them */
  topics: () => [...newsKeys.all, 'topics'] as const,
  popularTags: () => [...newsKeys.all, 'popular-tags'] as const,
  article: (id: number) => [...newsKeys.all, 'article', id] as const,
}

/** The home page's tech news, of one topic or all (cached by the api for 30 minutes). */
export const newsQueryOptions = (tag: string | null = null) =>
  queryOptions({
    queryKey: newsKeys.list(tag),
    queryFn: () =>
      apiFetch<NewsArticle[]>(
        tag ? `/news?${new URLSearchParams({ tag })}` : '/news',
        {
          cache: 'no-store',
        },
      ),
    staleTime: 10 * 60_000,
  })

export const newsArticleQueryOptions = (id: number) =>
  queryOptions({
    queryKey: newsKeys.article(id),
    queryFn: () =>
      apiFetch<NewsArticleDetail>(`/news/${id}`, { cache: 'no-store' }),
  })

/** The user's topics in tab order (the defaults until they pick some). */
export const newsTopicsQueryOptions = () =>
  queryOptions({
    queryKey: newsKeys.topics(),
    queryFn: () => apiFetch<string[]>('/news/topics', { cache: 'no-store' }),
  })

/** DEV.to's popular tags, offered in the topic picker (cached by the api for a day). */
export const popularTagsQueryOptions = () =>
  queryOptions({
    queryKey: newsKeys.popularTags(),
    queryFn: () => apiFetch<string[]>('/news/tags', { cache: 'no-store' }),
    staleTime: 60 * 60_000,
  })

/** A VnExpress tech story as `GET /api/news/vnexpress` answers it (summary only). */
export interface VnExpressArticle {
  id: number
  title: string
  summary: string
  url: string
  imageUrl: string | null
  publishedAt: string
}

/** One VnExpress feed (cached by the api for 30 minutes). */
export const vnexpressQueryOptions = (
  category: VnExpressCategory = DEFAULT_VNEXPRESS_CATEGORY,
) =>
  queryOptions({
    queryKey: [...newsKeys.all, 'vnexpress', category] as const,
    queryFn: () =>
      apiFetch<VnExpressArticle[]>(`/news/vnexpress?category=${category}`, {
        cache: 'no-store',
      }),
    staleTime: 10 * 60_000,
  })
