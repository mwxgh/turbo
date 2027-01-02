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

  /** Episodes of the exam in the order of the content file; the slug is the id. */
  async list(code: string) {
    const exam = getExam(code)
    const podcasts = await this.prisma.lingoPodcast.findMany({
      where: { exam: exam.code },
      orderBy: [{ order: 'asc' }, { title: 'asc' }],
      select: { slug: true, title: true, summary: true, difficulty: true },
    })
    return podcasts.map(({ slug, ...p }) => ({ id: slug, ...p }))
  }

  /** One episode with its transcript and a temporary audio URL. */
  async get(code: string, slug: string) {
    const exam = getExam(code)
    const podcast = await this.prisma.lingoPodcast.findUnique({
      where: { exam_slug: { exam: exam.code, slug } },
      select: {
        slug: true,
        title: true,
        summary: true,
        difficulty: true,
        audioKey: true,
        lines: true,
        sourceUrl: true,
      },
    })
    if (!podcast) throw new NotFoundException('Podcast not found')
    const { slug: id, audioKey, ...rest } = podcast
    // shortcut: reads the whole episode list for the neighbours, fine for a few hundred episodes.
    const all = await this.list(code)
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
