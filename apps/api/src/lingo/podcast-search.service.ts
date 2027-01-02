import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  Optional,
} from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'
import { type IndexDefinition, SearchIndex } from '@repo/infra/elasticsearch'

import { fold } from './card-search.service'
import type { PodcastContent } from './content-file'
import { getExam } from './specs'

// Bump the version when PODCAST_LINE_INDEX changes: the new index is built at start
const INDEX = 'lingo-podcast-lines-v1'
const EPISODES = 20
const LINES_PER_EPISODE = 3
const HITS = 300

/** One document per transcript line; English stemming, so "run" also finds "running". */
export const PODCAST_LINE_INDEX: IndexDefinition = {
  settings: {
    analysis: {
      filter: {
        english_stemmer: { type: 'stemmer', language: 'english' },
        english_possessive: { type: 'stemmer', language: 'possessive_english' },
      },
      analyzer: {
        english_folded: {
          type: 'custom',
          tokenizer: 'standard',
          filter: [
            'english_possessive',
            'lowercase',
            'asciifolding',
            'english_stemmer',
          ],
        },
      },
    },
  },
  mappings: {
    properties: {
      text: { type: 'text', analyzer: 'english_folded' },
      podcastId: { type: 'keyword' },
      exam: { type: 'keyword' },
      slug: { type: 'keyword', index: false },
      title: { type: 'keyword', index: false },
      series: { type: 'keyword', index: false },
      line: { type: 'integer', index: false },
      start: { type: 'float', index: false },
    },
  },
}

interface LineHit {
  slug: string
  title: string
  series: string
  line: number
  start: number
  text: string
}

export interface EpisodeHits {
  id: string
  title: string
  series: string
  matches: { line: number; start: number; text: string }[]
}

/** Episodes in order of their best line, a few lines each. */
function group(hits: LineHit[]): EpisodeHits[] {
  const episodes = new Map<string, EpisodeHits>()
  for (const { slug, title, series, line, start, text } of hits) {
    const episode = episodes.get(slug) ?? {
      id: slug,
      title,
      series,
      matches: [],
    }
    episodes.set(slug, episode)
    if (episode.matches.length < LINES_PER_EPISODE)
      episode.matches.push({ line, start, text })
  }
  return [...episodes.values()].slice(0, EPISODES)
}

/**
 * Finds podcast episodes by what is said in them. Elasticsearch: words stemmed, ranked,
 * "quoted" = that exact phrase; the index is rebuilt from /admin/system (imports write straight
 * to the database) and at start when it is new. Without it: a plain Postgres match.
 */
@Injectable()
export class PodcastSearchService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PodcastSearchService.name)
  // One rebuild at a time: an older run finishing last would put back stale lines
  private queue: Promise<void> = Promise.resolve()

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly index?: SearchIndex,
  ) {}

  get engine(): 'elasticsearch' | 'database' {
    return this.index ? 'elasticsearch' : 'database'
  }

  /** A new index (first deploy, version bump) is filled in the background. */
  onApplicationBootstrap() {
    void this.safely('create', async (index) => {
      if (await index.ensure(INDEX, PODCAST_LINE_INDEX)) await this.reindexAll()
    })
  }

  async search(code: string, q: string) {
    const exam = getExam(code).code
    const text = q.trim()
    const phrase = /^".+"$/.test(text)
    if (this.index)
      try {
        return group(await this.searchIndex(this.index, exam, text, phrase))
      } catch (error) {
        this.logger.warn(`search fell back to the database: ${String(error)}`)
      }
    return group(await this.searchDatabase(exam, text.replace(/^"|"$/g, '')))
  }

  private searchIndex(
    index: SearchIndex,
    exam: string,
    text: string,
    phrase: boolean,
  ) {
    const query = text.replace(/^"|"$/g, '')
    return index.search<LineHit>(INDEX, {
      size: HITS,
      _source: { excludes: ['podcastId', 'exam'] },
      query: {
        bool: {
          must: phrase
            ? { match_phrase: { text: query } }
            : { match: { text: { query, operator: 'and' } } },
          // The words side by side rank first
          should: phrase
            ? []
            : [{ match_phrase: { text: { query, slop: 2 } } }],
          filter: [{ term: { exam } }],
        },
      },
    })
  }

  private searchDatabase(exam: string, text: string) {
    const like = `%${fold(text).replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    return this.prisma.$queryRaw<LineHit[]>`
      SELECT p.slug, p.title, p.series, (l.n - 1)::int AS line,
        (l.value->>'start')::float AS start, l.value->>'text' AS text
      FROM lingo_podcasts p, jsonb_array_elements(p.lines) WITH ORDINALITY AS l(value, n)
      WHERE p.exam = ${exam} AND lower(l.value->>'text') LIKE ${like}
      ORDER BY p."order", l.n
      LIMIT ${HITS}`
  }

  /** Re-indexes every line of every podcast, then drops what is gone; runs queue up. Never throws. */
  reindexAll() {
    this.queue = this.queue.then(() => this.rebuild())
    return this.queue
  }

  private async rebuild() {
    await this.safely('reindex', async (index) => {
      await index.ensure(INDEX, PODCAST_LINE_INDEX)
      const ids: string[] = []
      for (let cursor: string | undefined; ;) {
        const podcasts = await this.prisma.lingoPodcast.findMany({
          select: {
            id: true,
            slug: true,
            exam: true,
            title: true,
            series: true,
            lines: true,
          },
          orderBy: { id: 'asc' },
          take: 20,
          ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        })
        if (!podcasts.length) break
        const batch = podcasts.map((p) => p.id)
        // An episode re-imported with fewer lines leaves none behind
        await index.deleteWhere(INDEX, { terms: { podcastId: batch } })
        await index.upsert(
          INDEX,
          podcasts.flatMap(({ id, lines, ...podcast }) =>
            (lines as unknown as PodcastContent['lines']).map((l, line) => ({
              id: `${id}:${line}`,
              podcastId: id,
              ...podcast,
              line,
              start: l.start,
              text: l.text,
            })),
          ),
          true,
        )
        ids.push(...batch)
        cursor = batch.at(-1)
      }
      await index.deleteWhere(
        INDEX,
        { bool: { must_not: { terms: { podcastId: ids } } } },
        true,
      )
      this.logger.log(`indexed the lines of ${ids.length} podcasts`)
    })
  }

  /** The index is derived data: a failure is logged, never thrown. */
  private async safely(
    what: string,
    run: (index: SearchIndex) => Promise<void>,
  ) {
    if (!this.index) return
    try {
      await run(this.index)
    } catch (error) {
      this.logger.error(
        `${what} failed: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
}
