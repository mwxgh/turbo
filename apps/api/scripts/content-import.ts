/**
 * Loads a learning-content file (Studio and / or Lingo) into the database of DATABASE_URL. The
 * only way content enters a database (ADR 0032): no content in TS files or the seed.
 *
 *   pnpm --filter api content:import <file.json> --dry-run   # validate only, writes nothing
 *   pnpm --filter api content:import <file.json>             # local database (apps/api/.env)
 *   DATABASE_URL=… pnpm --filter api content:import <file.json> --remote   # stg / prod
 *
 * File: `{ "studio": { "tracks": [...], "roadmaps": [...] }, "lingo": { "exam", "items",
 * "decks", "tests", "modules", "podcasts" } }` (StudioContentDto, lingoContentSchema). A Lingo item's `image` / `audio` (and a podcast's `audio`) may
 * be a file path relative to the JSON file: it is uploaded to the bucket of STORAGE_* (the
 * target environment's, like DATABASE_URL) under a key made from its hash. A FRAMEWORK track names its
 * LANGUAGE tracks by slug: `"languages": ["typescript", "javascript"]`. Every row is validated before
 * anything is written. Safe to run twice: rows are matched by slug / content hash / title / term.
 * Lingo rows are owned by the first admin user.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseEnv } from 'node:util'

import { HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'

import { NotificationsService } from '@repo/agenda/notifications'
import { createPrismaClient } from '@repo/db'
import type { PrismaService } from '@repo/db/nest'
import { validateDto } from '@repo/nest-common'

import { s3Client, storageConfig } from '../src/files/storage'
import { AdminService } from '../src/lingo/admin.service'
import { contentIssues, lingoContentSchema } from '../src/lingo/content-file'
import { attachMedia } from '../src/lingo/content-media'
import { issueLines } from '../src/lingo/specs/schemas'
import { AdminLearnService } from '../src/studio/admin-learn.service'
import { StudioContentDto } from '../src/studio/dto/learn.dto'

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--'))
const dryRun = args.includes('--dry-run')
if (!file)
  throw new Error('Usage: content:import <file.json> [--dry-run] [--remote]')

const raw = JSON.parse(readFileSync(file, 'utf8')) as {
  studio?: unknown
  lingo?: unknown
}
const problems: string[] = []

// Local files → storage keys before validation (the schema only accepts keys)
const media = raw.lingo
  ? attachMedia(raw.lingo, dirname(file))
  : { files: [], problems: [] }
problems.push(...media.problems)

const studio = raw.studio ? validateDto(StudioContentDto, raw.studio) : null
if (studio && !studio.ok)
  problems.push(...studio.errors.map((e) => `studio.${e}`))

const lingo = raw.lingo ? lingoContentSchema.safeParse(raw.lingo) : null
if (lingo && !lingo.success)
  problems.push(...issueLines(lingo.error).map((e) => `lingo.${e}`))
else if (lingo) problems.push(...contentIssues(lingo.data))

if (problems.length) {
  console.error(`${problems.length} problems, nothing written:`)
  for (const line of problems.slice(0, 50)) console.error(`  ${line}`)
  process.exit(1)
}
const counts = {
  tracks: studio?.ok ? (studio.data.tracks?.length ?? 0) : 0,
  lessons: studio?.ok
    ? (studio.data.tracks ?? []).reduce(
        (n, t) => n + (t.lessons?.length ?? 0),
        0,
      )
    : 0,
  roadmaps: studio?.ok ? (studio.data.roadmaps?.length ?? 0) : 0,
  items: lingo?.success
    ? Object.values(lingo.data.items).reduce((n, i) => n + i.length, 0)
    : 0,
  decks: lingo?.success ? lingo.data.decks.length : 0,
  tests: lingo?.success ? lingo.data.tests.length : 0,
  lingoLessons: lingo?.success
    ? lingo.data.modules.reduce((n, m) => n + m.lessons.length, 0)
    : 0,
  podcasts: lingo?.success ? lingo.data.podcasts.length : 0,
  files: media.files.length,
}
console.log('Valid:', counts)
if (dryRun) process.exit(0)

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')
const target = new URL(url)
console.log(
  `Target: ${target.hostname}:${target.port}${target.pathname} schema=${target.searchParams.get('schema') ?? 'public'}`,
)
// Anything but apps/api/.env (a tunnel to a server is 127.0.0.1 too) needs --remote on purpose
const envFile = new URL('../.env', import.meta.url)
const localEnv = existsSync(envFile)
  ? parseEnv(readFileSync(envFile, 'utf8'))
  : {}
if (url !== localEnv.DATABASE_URL && !args.includes('--remote'))
  throw new Error(
    'Not the database of apps/api/.env: add --remote to write to it',
  )

if (media.files.length) {
  const servers = process.env.STORAGE_CORE_S3_SERVERS ?? ''
  // Rows of a server pointing at files in the local bucket would break: storage moves with the database
  if (
    url !== localEnv.DATABASE_URL &&
    servers === localEnv.STORAGE_CORE_S3_SERVERS
  )
    throw new Error(
      'Remote database with the local storage of apps/api/.env: set STORAGE_CORE_S3_SERVERS / STORAGE_BUCKET of the target',
    )
  const config = storageConfig({
    STORAGE_CORE_S3_SERVERS: servers,
    STORAGE_BUCKET: process.env.STORAGE_BUCKET ?? '',
  })
  if (!config.bucket) throw new Error('STORAGE_BUCKET is not set')
  console.log(`Storage: ${config.endpoint} bucket=${config.bucket}`)
  const s3 = s3Client(config)
  let uploaded = 0
  try {
    for (const { path, key, contentType } of media.files) {
      const stored = await s3
        .send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }))
        .then(
          () => true,
          () => false,
        )
      if (stored) continue
      await s3.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: readFileSync(path),
          ContentType: contentType,
        }),
      )
      uploaded++
    }
  } finally {
    s3.destroy()
  }
  console.log(
    `Files: ${uploaded} uploaded, ${media.files.length - uploaded} already stored`,
  )
}

const prisma = createPrismaClient(url)
try {
  // The services only need the client: no Nest container for a one-off script
  const db = prisma as unknown as PrismaService
  // New tests and tracks notify every user (stored only: no socket here, the bell loads them)
  const notifications = new NotificationsService(db)
  if (studio?.ok)
    console.log(
      'Studio:',
      await new AdminLearnService(db, notifications).importContent(studio.data),
    )
  if (lingo?.success) {
    const admin = await prisma.user.findFirst({
      where: { role: 'ADMIN' },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    })
    if (!admin) throw new Error('No admin user: run `pnpm db:seed` first')
    const { items, cards, tests, lessons, podcasts } = await new AdminService(
      db,
      undefined,
      notifications,
    ).importContent(admin.id, lingo.data)
    console.log(
      `Lingo items: ${items.succeeded} new, ${items.duplicates} kept, ${items.failed} invalid`,
    )
    console.log(
      `Lingo cards: ${cards.succeeded} new, ${cards.duplicates} updated, in ${cards.decks} decks`,
    )
    console.log(`Lingo tests: ${tests.map((t) => t.title).join(', ') || '–'}`)
    console.log(`Lingo lessons: ${lessons}`)
    console.log(`Lingo podcasts: ${podcasts}`)
  }
} finally {
  await prisma.$disconnect()
}
