import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common'

import { NotificationsService } from '@repo/agenda/notifications'
import {
  LingoBatchSource,
  LingoContentStatus,
  LingoTestKind,
  Prisma,
  toPrismaListArgs,
} from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import {
  ACTIVITY_DAYS,
  type ListQuery,
  activitySince,
  dailyCounts,
  paginated,
  toDateKey,
} from '@repo/utils'

import { CardSearchService } from './card-search.service'
import { itemCreateData, itemHash } from './content'
import type {
  DeckContent,
  LingoContent,
  ModuleContent,
  PodcastContent,
  TestContent,
} from './content-file'
import type { CreateDeckDto } from './dto/admin.dto'
import { itemListSpec } from './lingo.list-spec'
import { findPart, getExam, getPart } from './specs'
import { parseCsv } from './specs/csv'
import { cardRowSchema, issueLines, itemSchema } from './specs/schemas'

export interface RowError {
  /** 1-based item index (JSON) or CSV line (header = line 1) */
  line: number
  issues: string[]
}

export interface ImportResult {
  batchId?: string
  succeeded: number
  duplicates: number
  failed: number
  errors: RowError[]
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    // Absent in scripts (content-import): the api re-indexes at start or from /admin/system
    @Optional() private readonly search?: CardSearchService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  /**
   * Teacher dashboard for one exam: items, tests and lessons per status, learners active in the
   * last ACTIVITY_DAYS days and the attempts they submitted per day.
   */
  async dashboard(code: string, now = new Date()) {
    const exam = getExam(code).code
    const since = activitySince(now)
    const [items, tests, lessons, attempts] = await Promise.all([
      this.prisma.lingoItem.groupBy({
        by: ['status'],
        where: { exam },
        _count: { _all: true },
      }),
      this.prisma.lingoTest.groupBy({
        by: ['status'],
        where: { exam },
        _count: { _all: true },
      }),
      this.prisma.lingoLesson.groupBy({
        by: ['status'],
        where: { module: { exam } },
        _count: { _all: true },
      }),
      this.prisma.lingoAttempt.findMany({
        where: { exam, submittedAt: { gte: since } },
        select: { userId: true, submittedAt: true },
      }),
    ])
    const byStatus = (
      rows: { status: LingoContentStatus; _count: { _all: number } }[],
    ) =>
      Object.fromEntries(
        Object.values(LingoContentStatus).map((status) => [
          status,
          rows.find((r) => r.status === status)?._count._all ?? 0,
        ]),
      ) as Record<LingoContentStatus, number>
    const activity = dailyCounts(
      attempts.map((a) => a.submittedAt!),
      ACTIVITY_DAYS,
      now,
    )
    const window = new Set(activity.map((d) => d.date))
    return {
      items: byStatus(items),
      tests: byStatus(tests),
      lessons: byStatus(lessons),
      /** Learners with a submitted attempt in the chart's days */
      activeLearners: new Set(
        attempts
          .filter((a) => window.has(toDateKey(a.submittedAt!)))
          .map((a) => a.userId),
      ).size,
      /** Attempts submitted per day, the last ACTIVITY_DAYS days, today last */
      activity,
    }
  }

  /**
   * Validates every item against the part's schema; valid, new ones are stored as `status`
   * (DRAFT by default: they wait for review). Invalid rows are reported, not fatal.
   */
  async importItems(
    userId: string,
    input: {
      exam: string
      part: string
      items: unknown[]
      fileName?: string
      source?: LingoBatchSource
      status?: LingoContentStatus
    },
  ): Promise<ImportResult> {
    const exam = getExam(input.exam)
    getPart(exam, input.part)
    const batch = await this.prisma.lingoBatch.create({
      data: {
        source: input.source ?? LingoBatchSource.IMPORT,
        exam: exam.code,
        part: input.part,
        fileName: input.fileName ?? null,
        createdById: userId,
      },
    })
    const stored = await this.storeItems(
      batch.id,
      exam.code,
      input.part,
      input.items,
      () => input.status ?? LingoContentStatus.DRAFT,
    )
    await this.prisma.lingoBatch.update({
      where: { id: batch.id },
      data: {
        succeeded: stored.succeeded,
        failed: stored.failed,
        errors: stored.errors.length
          ? (stored.errors as unknown as Prisma.InputJsonValue)
          : undefined,
      },
    })
    const { ids: _ids, ...result } = stored
    return { batchId: batch.id, ...result }
  }

  /**
   * Validates and stores items into an existing batch (imports, AI runs). `statusOf` gets the
   * index of each raw item. Same text as a stored item (or an earlier one here) is skipped.
   */
  async storeItems(
    batchId: string,
    examCode: string,
    partCode: string,
    raw: unknown[],
    statusOf: (index: number) => LingoContentStatus,
  ): Promise<ImportResult & { ids: string[] }> {
    const exam = getExam(examCode)
    const { section, part } = getPart(exam, partCode)
    const schema = itemSchema(exam, part)

    const errors: RowError[] = []
    const valid = raw.flatMap((input, i) => {
      const result = schema.safeParse(input)
      if (result.success) return [{ item: result.data, index: i }]
      errors.push({ line: i + 1, issues: issueLines(result.error) })
      return []
    })

    // Skip items already stored (same text), including repeats inside the input
    const hashes = valid.map(({ item }) => itemHash(exam.code, part.code, item))
    const existing = new Set(
      (
        await this.prisma.lingoItem.findMany({
          where: { exam: exam.code, contentHash: { in: hashes } },
          select: { contentHash: true },
        })
      ).map((i) => i.contentHash),
    )
    const fresh = valid.filter((_, i) => {
      const hash = hashes[i]!
      if (existing.has(hash)) return false
      existing.add(hash)
      return true
    })

    // One create per item (nested questions), not one transaction: a parallel run writing
    // the same text must cost that item only, not the whole batch
    const ids: string[] = []
    for (const { item, index } of fresh)
      try {
        const created = await this.prisma.lingoItem.create({
          data: itemCreateData(
            exam,
            section,
            part,
            item,
            statusOf(index),
            batchId,
          ),
          select: { id: true },
        })
        ids.push(created.id)
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error
      }
    return {
      ids,
      succeeded: ids.length,
      duplicates: valid.length - ids.length,
      failed: errors.length,
      errors,
    }
  }

  /** One item from the admin form: same validation as an import, 400 if invalid or a duplicate. */
  async createItem(userId: string, exam: string, part: string, item: unknown) {
    const result = await this.importItems(userId, {
      exam,
      part,
      items: [item],
      source: LingoBatchSource.MANUAL,
    })
    if (result.failed) throw new BadRequestException(result.errors[0]!.issues)
    if (result.duplicates)
      throw new BadRequestException(['This item already exists'])
    return result
  }

  async listItems(query: ListQuery) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.LingoItemWhereInput,
      Prisma.LingoItemOrderByWithRelationInput
    >(itemListSpec, query)
    const [items, total] = await Promise.all([
      this.prisma.lingoItem.findMany({
        where,
        ...args,
        include: { questions: { orderBy: { order: 'asc' } } },
      }),
      this.prisma.lingoItem.count({ where }),
    ])
    return paginated(items, total, query)
  }

  /** Rebuilds the card search index: `content:import` writes straight to the database and cannot reach it. */
  async reindexSearch() {
    await this.search?.reindexAll()
    return { engine: this.search?.engine ?? 'database' }
  }

  async setStatus(ids: string[], status: LingoContentStatus) {
    if (status === LingoContentStatus.PUBLISHED) {
      // Photo parts (TOEIC Part 1) cannot go out without their photo
      const missing = await this.prisma.lingoItem.findMany({
        where: { id: { in: ids }, imageKey: null },
        select: { exam: true, part: true },
      })
      const needsPhoto = missing.filter((item) =>
        findPart(getExam(item.exam), item.part)?.part.media.includes('image'),
      )
      if (needsPhoto.length)
        throw new BadRequestException(
          `${needsPhoto.length} photo item(s) have no photo yet: upload one first`,
        )
    } else {
      // Learners draw a published test's items without looking at their status
      const live = await this.prisma.lingoTest.findFirst({
        where: {
          status: LingoContentStatus.PUBLISHED,
          items: { some: { itemId: { in: ids } } },
        },
        select: { title: true },
      })
      if (live)
        throw new BadRequestException(
          `Item(s) belong to the published test "${live.title}": take the test down first`,
        )
    }
    const { count } = await this.prisma.lingoItem.updateMany({
      where: { id: { in: ids } },
      data: { status },
    })
    return { updated: count }
  }

  /** Attaches an uploaded photo (TOEIC Part 1) or printed graphic (Part 3, 4, 6, 7) to an item. */
  async setImage(id: string, key: string) {
    if (!/^uploads\/[\w./-]+$/.test(key) || key.split('/').includes('..'))
      throw new BadRequestException('Not an uploaded file key')
    const item = await this.prisma.lingoItem.findUnique({
      where: { id },
      select: { exam: true, part: true },
    })
    if (!item) throw new NotFoundException('Item not found')
    const part = findPart(getExam(item.exam), item.part)?.part
    if (!part?.media.includes('image') && !part?.graphic)
      throw new BadRequestException(`${item.part} items have no photo`)
    return this.prisma.lingoItem.update({
      where: { id },
      data: { imageKey: key },
      select: { id: true, imageKey: true },
    })
  }

  batches() {
    return this.prisma.lingoBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { createdBy: { select: { id: true, name: true, email: true } } },
    })
  }

  createDeck(body: CreateDeckDto) {
    if (body.exam) getExam(body.exam)
    return this.prisma.lingoDeck.create({ data: { ...body, ownerId: null } })
  }

  /** CSV rows → cards of a system deck; existing terms are skipped. */
  async importCards(deckId: string, csv: string): Promise<ImportResult> {
    const deck = await this.prisma.lingoDeck.findFirst({
      where: { id: deckId, ownerId: null },
    })
    if (!deck) throw new NotFoundException('Deck not found')
    return this.insertCards(deck.id, parseCsv(csv), 2)
  }

  /**
   * Loads a content file (`scripts/content-import.ts`): its items PUBLISHED, then each test (its
   * items first), then the decks, the course modules and the podcasts. Safe to run twice: stored items, tests (by title)
   * and cards (by term) are kept; a card, module, lesson or podcast (by slug) is updated from the file.
   */
  async importContent(userId: string, content: LingoContent) {
    const exam = getExam(content.exam)
    const items = {
      succeeded: 0,
      duplicates: 0,
      failed: 0,
      errors: [] as ImportResult['errors'],
    }
    await this.checkLessonSlugs(exam.code, content.modules)
    const importParts = async (
      parts: Record<string, unknown[]>,
      fileName: string,
    ) => {
      for (const [part, partItems] of Object.entries(parts)) {
        const r = await this.importItems(userId, {
          exam: exam.code,
          part,
          items: partItems,
          fileName,
          status: LingoContentStatus.PUBLISHED,
        })
        items.succeeded += r.succeeded
        items.duplicates += r.duplicates
        items.failed += r.failed
        items.errors.push(...r.errors)
      }
    }
    await importParts(content.items, 'content')
    const tests: { id: string; title: string }[] = []
    for (const test of content.tests) {
      await importParts(test.items, `test: ${test.title}`)
      tests.push(await this.publishedTest(userId, exam.code, test))
    }
    const cards = { succeeded: 0, duplicates: 0, failed: 0, decks: 0 }
    for (const deck of content.decks) {
      const r = await this.importDeck(exam.code, deck)
      cards.succeeded += r.succeeded
      cards.duplicates += r.duplicates
      cards.decks++
    }
    for (const [order, module] of content.modules.entries())
      await this.importModule(exam.code, module, order)
    for (const [order, podcast] of content.podcasts.entries())
      await this.importPodcast(exam.code, podcast, order)
    await this.search?.reindexAll()
    for (const test of tests)
      await this.notifications?.contentPublished(`lingo-test:${test.id}`, {
        title: `Đề mới: ${test.title}`,
        body: 'Một đề thi mới vừa được mở trong thư viện đề Lingo.',
        href: `/lingo/tests/${test.id}`,
      })
    const lessons = content.modules.reduce((n, m) => n + m.lessons.length, 0)
    return { items, cards, tests, lessons, podcasts: content.podcasts.length }
  }

  /** A podcast upserted by slug, in file order. */
  private async importPodcast(
    examCode: string,
    { audio, ...podcast }: PodcastContent,
    order: number,
  ) {
    const data = { ...podcast, audioKey: audio, order }
    await this.prisma.lingoPodcast.upsert({
      where: { exam_slug: { exam: examCode, slug: podcast.slug } },
      create: { ...data, exam: examCode },
      update: data,
    })
  }

  /** Lesson slugs are unique across exams: refuse to take over another course's lesson. */
  private async checkLessonSlugs(examCode: string, modules: ModuleContent[]) {
    const slugs = modules.flatMap((m) => m.lessons.map((l) => l.slug))
    if (!slugs.length) return
    const taken = await this.prisma.lingoLesson.findMany({
      where: { slug: { in: slugs }, module: { exam: { not: examCode } } },
      select: { slug: true },
    })
    if (taken.length)
      throw new ConflictException(
        `Lessons of another exam: ${taken.map((l) => l.slug).join(', ')}`,
      )
  }

  /** A course module and its lessons, upserted by slug in file order; lessons are PUBLISHED. */
  private async importModule(
    examCode: string,
    { lessons, ...module }: ModuleContent,
    order: number,
  ) {
    const { id: moduleId } = await this.prisma.lingoLessonModule.upsert({
      where: { exam_slug: { exam: examCode, slug: module.slug } },
      create: { ...module, exam: examCode, order },
      update: { ...module, order },
    })
    for (const [i, lesson] of lessons.entries()) {
      const data = {
        ...lesson,
        moduleId,
        order: i,
        status: LingoContentStatus.PUBLISHED,
      }
      await this.prisma.lingoLesson.upsert({
        where: { slug: lesson.slug },
        create: data,
        update: data,
      })
    }
  }

  /** A system deck found by title (made once); its cards upserted by term. */
  private async importDeck(examCode: string, { cards, ...deck }: DeckContent) {
    const { id: deckId } =
      (await this.prisma.lingoDeck.findFirst({
        where: { ownerId: null, exam: examCode, title: deck.title },
      })) ??
      (await this.prisma.lingoDeck.create({
        data: {
          exam: examCode,
          title: deck.title,
          description: deck.description,
          language: 'en',
        },
      }))
    const stored = new Map(
      (
        await this.prisma.lingoCard.findMany({
          where: { deckId },
          select: { id: true, term: true },
        })
      ).map((c) => [c.term.toLowerCase(), c.id]),
    )
    const fresh: Prisma.LingoCardCreateManyInput[] = []
    const seen = new Set<string>()
    for (const card of cards) {
      const data = { ...card, topic: deck.topic, deckId }
      const key = card.term.toLowerCase()
      // The same term twice in one file is stored once (first wins), like a stored one
      if (seen.has(key)) continue
      seen.add(key)
      const id = stored.get(key)
      if (!id) fresh.push(data)
      else
        await this.prisma.lingoCard.update({
          where: { id },
          data: { ...data, extensions: data.extensions ?? Prisma.DbNull },
        })
    }
    const { count } = await this.prisma.lingoCard.createMany({ data: fresh })
    return { succeeded: count, duplicates: cards.length - count }
  }
  /**
   * A published test of imported items, found by title (made once). Items are matched by
   * content hash, so the test also gets items that were already imported elsewhere.
   */
  private async publishedTest(
    userId: string,
    examCode: string,
    fixture: TestContent,
  ) {
    const existing = await this.prisma.lingoTest.findFirst({
      where: { exam: examCode, title: fixture.title },
      select: { id: true, title: true },
    })
    if (existing) return existing
    const exam = getExam(examCode)
    const hashes = exam.sections.flatMap((section) =>
      section.parts.flatMap((part) =>
        (fixture.items[part.code] ?? []).flatMap((raw) => {
          const parsed = itemSchema(exam, part).safeParse(raw)
          return parsed.success
            ? [itemHash(exam.code, part.code, parsed.data)]
            : []
        }),
      ),
    )
    const found = await this.prisma.lingoItem.findMany({
      where: {
        exam: exam.code,
        contentHash: { in: hashes },
        status: LingoContentStatus.PUBLISHED,
      },
      select: { id: true, contentHash: true },
    })
    const ids = new Map(found.map((i) => [i.contentHash, i.id]))
    // Exam order: parts in order, items as written
    const itemIds = hashes.flatMap((h) => ids.get(h) ?? [])
    const written = Object.values(fixture.items).flat().length
    // An invalid, draft or unpublished item would silently shrink the published test
    if (itemIds.length !== written)
      throw new BadRequestException(
        `Test "${fixture.title}": ${written - itemIds.length} of ${written} items are invalid or not published`,
      )
    return this.prisma.lingoTest.create({
      data: {
        exam: exam.code,
        kind: fixture.kind === 'FULL' ? LingoTestKind.FULL : LingoTestKind.MINI,
        title: fixture.title,
        description: fixture.description,
        status: LingoContentStatus.PUBLISHED,
        createdById: userId,
        items: { create: itemIds.map((itemId, order) => ({ itemId, order })) },
      },
      select: { id: true, title: true },
    })
  }

  /** Validated CSV / AI rows → cards of a deck; existing terms are skipped. */
  async insertCards(
    deckId: string,
    rows: unknown[],
    firstLine: number,
  ): Promise<ImportResult> {
    const errors: RowError[] = []
    const valid = rows.flatMap((raw, i) => {
      const result = cardRowSchema.safeParse(raw)
      if (result.success) return [result.data]
      errors.push({ line: i + firstLine, issues: issueLines(result.error) })
      return []
    })
    const { count } = await this.prisma.lingoCard.createMany({
      data: valid.map((row) => ({ ...row, deckId })),
      skipDuplicates: true,
    })
    if (count) await this.search?.reindexDecks([deckId])
    return {
      succeeded: count,
      duplicates: valid.length - count,
      failed: errors.length,
      errors,
    }
  }
}
