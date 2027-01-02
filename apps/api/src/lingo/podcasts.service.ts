import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '@repo/db/nest'

import { FilesService } from '../files/files.service'
import { getExam } from './specs'

/** Listening episodes of a course, played with their timed transcript. */
@Injectable()
export class PodcastsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
  ) {}

  /** Episodes of the exam (of one series when given) in the order of the content file; the slug is the id. */
  async list(code: string, series?: string) {
    const exam = getExam(code)
    const podcasts = await this.prisma.lingoPodcast.findMany({
      where: { exam: exam.code, series },
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      select: {
        slug: true,
        title: true,
        series: true,
        summary: true,
        difficulty: true,
      },
    })
    return podcasts.map(({ slug, ...p }) => ({ id: slug, ...p }))
  }

  /** Series of the exam by name with their episode count and levels, in the order first imported. */
  async series(code: string) {
    const exam = getExam(code)
    const rows = await this.prisma.lingoPodcast.groupBy({
      by: ['series', 'difficulty'],
      where: { exam: exam.code },
      _count: true,
      _min: { order: true },
    })
    const bySeries = new Map<
      string,
      {
        name: string
        count: number
        difficulties: (typeof rows)[number]['difficulty'][]
        first: number
      }
    >()
    for (const r of rows) {
      const s = bySeries.get(r.series) ?? {
        name: r.series,
        count: 0,
        difficulties: [],
        first: Infinity,
      }
      s.count += r._count
      s.difficulties.push(r.difficulty)
      s.first = Math.min(s.first, r._min.order ?? 0)
      bySeries.set(r.series, s)
    }
    return [...bySeries.values()]
      .sort((a, b) => a.first - b.first || a.name.localeCompare(b.name))
      .map(({ first: _first, ...s }) => s)
  }

  /** One episode with its transcript and a temporary audio URL. */
  async get(code: string, slug: string) {
    const exam = getExam(code)
    const podcast = await this.prisma.lingoPodcast.findUnique({
      where: { exam_slug: { exam: exam.code, slug } },
      select: {
        slug: true,
        title: true,
        series: true,
        summary: true,
        difficulty: true,
        audioKey: true,
        lines: true,
        sourceUrl: true,
      },
    })
    if (!podcast) throw new NotFoundException('Podcast not found')
    const { slug: id, audioKey, ...rest } = podcast
    // shortcut: reads the series' episode list for the neighbours, fine for a few hundred episodes a series.
    const all = await this.list(code, podcast.series)
    const at = all.findIndex((p) => p.id === id)
    const link = (p?: { id: string; title: string }) =>
      p ? { id: p.id, title: p.title } : null
    return {
      id,
      ...rest,
      audioUrl: await this.files.readUrl(audioKey),
      prev: link(all[at - 1]),
      next: link(all[at + 1]),
    }
  }
}
