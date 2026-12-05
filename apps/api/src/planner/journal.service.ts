import { Injectable } from '@nestjs/common'

import { type Prisma, toPrismaListArgs } from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import { type ListQuery, paginated } from '@repo/utils'

import { toDay, today } from './dates'
import type {
  CreatePlannerJournalEntryDto,
  UpdatePlannerJournalEntryDto,
} from './dto/planner-journal.dto'
import { journalListSpec } from './journal.list-spec'

/** The user's journal; the dashboard check-in is an entry of today. */
@Injectable()
export class JournalService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, query: ListQuery) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.PlannerJournalEntryWhereInput,
      Prisma.PlannerJournalEntryOrderByWithRelationInput
    >(journalListSpec, query)
    const scoped = { ...where, userId }
    const [items, total] = await Promise.all([
      this.prisma.plannerJournalEntry.findMany({ where: scoped, ...args }),
      this.prisma.plannerJournalEntry.count({ where: scoped }),
    ])
    return paginated(items, total, query)
  }

  create(userId: string, { date, ...data }: CreatePlannerJournalEntryDto) {
    return this.prisma.plannerJournalEntry.create({
      data: { ...data, userId, date: date ? toDay(date) : today() },
    })
  }

  /** Another user's id is a 404 (P2025), like a missing one. */
  update(
    userId: string,
    id: string,
    { date, ...data }: UpdatePlannerJournalEntryDto,
  ) {
    return this.prisma.plannerJournalEntry.update({
      where: { id, userId },
      data: { ...data, date: date ? toDay(date) : undefined },
    })
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.plannerJournalEntry.delete({ where: { id, userId } })
  }
}
