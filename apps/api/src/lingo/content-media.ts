import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'

import { UPLOAD_PREFIX } from '../files/files.service'

/** Item fields that hold a file: a storage key (`uploads/…`) or, in a content file, a local path. */
const MEDIA_FIELDS = ['image', 'audio'] as const

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

export interface MediaFile {
  path: string
  key: string
  contentType: string
}

/**
 * Replaces local file paths of `image` / `audio` in a raw Lingo content file (`items`, each
 * test's `items` and `podcasts`) with storage keys, in place. The key is the file's hash: the same
 * file always gets the same key, so importing twice uploads nothing new. Paths are relative to `baseDir`.
 */
export function attachMedia(lingo: unknown, baseDir: string) {
  const files = new Map<string, MediaFile>()
  const problems: string[] = []
  const root = lingo as {
    items?: Record<string, unknown[]>
    tests?: { title?: string; items?: Record<string, unknown[]> }[]
    podcasts?: unknown[]
  }
  const groups = [
    ['items', root.items] as const,
    ...(root.tests ?? []).map((t) => [`test "${t.title}"`, t.items] as const),
  ]
  const entries = [
    ...groups.flatMap(([where, parts]) =>
      Object.entries(parts ?? {}).flatMap(([code, items]) =>
        items.map((item, i) => [`${where} ${code}[${i}]`, item] as const),
      ),
    ),
    ...(root.podcasts ?? []).map((p, i) => [`podcasts[${i}]`, p] as const),
  ]
  for (const [where, item] of entries) {
    if (!item || typeof item !== 'object') continue
    const fields = item as Record<string, unknown>
    for (const field of MEDIA_FIELDS) {
      const value = fields[field]
      if (typeof value !== 'string' || value.startsWith(UPLOAD_PREFIX)) continue
      const at = `${where}.${field}`
      const path = resolve(baseDir, value)
      const contentType = CONTENT_TYPES[extname(path).toLowerCase()]
      if (!contentType) {
        problems.push(`${at}: unsupported file type ${value}`)
        continue
      }
      if (!existsSync(path)) {
        problems.push(`${at}: file not found ${value}`)
        continue
      }
      const hash = createHash('sha256').update(readFileSync(path)).digest('hex')
      const key = `${UPLOAD_PREFIX}lingo/${hash}${extname(path).toLowerCase()}`
      files.set(key, { path, key, contentType })
      fields[field] = key
    }
  }
  return { files: [...files.values()], problems }
}
