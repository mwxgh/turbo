import { Injectable } from '@nestjs/common'

import { Prisma } from '@repo/db'
import { PrismaService } from '@repo/db/nest'

const LIMIT = 20

// Vietnamese (and common Latin) accents → plain letters, the same in SQL and in JS
const ACCENTED =
  'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ'
const PLAIN =
  'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
const PLAIN_OF = new Map([...ACCENTED].map((c, i) => [c, PLAIN[i]!]))

/** Lowercase, accents folded, spaces collapsed: "Hợp  Đồng" → "hop dong". */
export const fold = (text: string) =>
  [...text.normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ')]
    .map((c) => PLAIN_OF.get(c) ?? c)
    .join('')

const folded = (column: Prisma.Sql) =>
  Prisma.sql`translate(lower(${column}), ${ACCENTED}, ${PLAIN})`

export interface CardHit {
  id: string
  term: string
  pos: string | null
  reading: string | null
  meaningVi: string
  example: string | null
  exampleVi: string | null
  deckId: string
  deckTitle: string
}

/**
 * Search over the cards a learner can see (system decks + their own), in Postgres: accents
 * optional, ranked whole term > term start > word start > meaning > từ mở rộng > example,
 * then near spellings of the term (pg_trgm, 4+ letters).
 */
@Injectable()
export class CardSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(
    userId: string,
    q: string,
    exam?: string,
  ): Promise<{ items: CardHit[] }> {
    const needle = fold(q)
    if (!needle) return { items: [] }
    const like = needle.replace(/[\\%_]/g, (c) => `\\${c}`)
    const term = folded(Prisma.sql`c.term`)
    const score = Prisma.sql`(CASE
        WHEN ${term} = ${needle} THEN 100
        WHEN ${term} LIKE ${like + '%'} THEN 60
        WHEN ' ' || ${term} LIKE ${'% ' + like + '%'} THEN 40
        WHEN ${folded(Prisma.sql`c.meaning_vi`)} LIKE ${'%' + like + '%'} THEN 30
        WHEN ${folded(Prisma.sql`coalesce(c.extensions::text, '')`)} LIKE ${'%' + like + '%'} THEN 15
        WHEN ${folded(Prisma.sql`coalesce(c.example, '')`)} LIKE ${'%' + like + '%'} THEN 5
        WHEN length(${needle}) >= 4 AND similarity(${needle}, ${term}) >= 0.45
          THEN 20 * similarity(${needle}, ${term})
        ELSE 0 END)`
    const query = Prisma.sql`
      SELECT * FROM (
        SELECT c.id, c.term, c.pos, c.reading, c.meaning_vi AS "meaningVi", c.example,
          c.example_vi AS "exampleVi", c.deck_id AS "deckId", d.title AS "deckTitle",
          ${score} AS score
        FROM lingo_cards c JOIN lingo_decks d ON d.id = c.deck_id
        WHERE (d.owner_id IS NULL OR d.owner_id = ${userId}::uuid)
          ${exam ? Prisma.sql`AND d.exam = ${exam}` : Prisma.empty}
      ) hits
      WHERE score > 0
      ORDER BY score DESC, length(term), term
      LIMIT ${LIMIT}`
    const items =
      await this.prisma.$queryRaw<(CardHit & { score: number })[]>(query)
    return { items: items.map(({ score: _, ...hit }) => hit) }
  }
}
