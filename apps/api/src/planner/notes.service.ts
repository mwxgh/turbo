import { Injectable } from '@nestjs/common'

import { type Prisma, toPrismaListArgs } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import { type ListQuery, paginated } from '@repo/utils'

import type {
  CreatePlannerNoteDto,
  UpdatePlannerNoteDto,
} from './dto/planner-note.dto'
import { notesListSpec } from './notes.list-spec'

/** The user's notes. */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Pinned notes always come first; the query's sort orders each group. */
  async list(userId: string, query: ListQuery) {
    const { where, orderBy, ...args } = toPrismaListArgs<
      Prisma.PlannerNoteWhereInput,
      Prisma.PlannerNoteOrderByWithRelationInput
    >(notesListSpec, query)
    const scoped = { ...where, userId }
    const [items, total] = await Promise.all([
      this.prisma.plannerNote.findMany({
        where: scoped,
        orderBy: [{ pinned: 'desc' }, ...orderBy],
        ...args,
      }),
      this.prisma.plannerNote.count({ where: scoped }),
    ])
    return paginated(items, total, query)
  }

  create(userId: string, data: CreatePlannerNoteDto) {
    return this.prisma.plannerNote.create({ data: { ...data, userId } })
  }

  /** Another user's id is a 404 (P2025), like a missing one. */
  update(userId: string, id: string, data: UpdatePlannerNoteDto) {
    return this.prisma.plannerNote.update({ where: { id, userId }, data })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.plannerNote.delete({ where: { id, userId } })
  }
}
