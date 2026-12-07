import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'

import {
  type PlannerActivityAction,
  type PlannerTask,
  type Prisma,
  toPrismaListArgs,
} from '@repo/db'
import { PrismaService } from '@repo/db/nest'
import { type ListQuery, paginated } from '@repo/utils'

import { toDay } from './dates'
import type {
  CreatePlannerTaskDto,
  PlannerRangeQueryDto,
  UpdatePlannerTaskDto,
} from './dto/planner-task.dto'
import { activityListSpec, plannerListSpec } from './planner.list-spec'

/** Widest calendar range one request may load (a month view with its spill-over weeks fits). */
export const MAX_RANGE_DAYS = 62

const DAY_MS = 86_400_000

/** `undefined` keeps the column, `null` clears it. */
const day = (value: string | null | undefined) =>
  value === undefined ? undefined : value && toDay(value)

/** The fields the activity log keeps and "undo" puts back (the date as `yyyy-MM-dd`, times as ISO). */
const FIELDS = [
  'title',
  'note',
  'status',
  'priority',
  'date',
  'startMinute',
  'durationMinutes',
  'color',
  'position',
  'completedAt',
] as const
type Field = (typeof FIELDS)[number]
type Snapshot = Partial<Record<Field, string | number | null>>

function snapshot(task: PlannerTask, fields: readonly Field[] = FIELDS) {
  const out: Snapshot = {}
  for (const field of fields) {
    const value = task[field]
    out[field] =
      value instanceof Date
        ? field === 'date'
          ? value.toISOString().slice(0, 10)
          : value.toISOString()
        : value
  }
  return out
}

/** A snapshot back to what Prisma takes (dates as Date). */
function fromSnapshot(data: Snapshot) {
  const { date, completedAt, ...rest } = data
  return {
    ...rest,
    ...(date === undefined ? {} : { date: day(date as string | null) }),
    ...(completedAt === undefined
      ? {}
      : { completedAt: completedAt && new Date(completedAt) }),
  } as Prisma.PlannerTaskUncheckedUpdateInput
}

/** A board reorder only changes `position`: not worth a line in the log. */
const isNoise = (fields: Field[]) =>
  fields.length === 0 || (fields.length === 1 && fields[0] === 'position')

@Injectable()
export class PlannerService {
  private readonly logger = new Logger(PlannerService.name)

  constructor(private readonly prisma: PrismaService) {}

  /** The user's tasks dated inside [from, to] plus the whole backlog (no date). */
  async findRange(userId: string, { from, to }: PlannerRangeQueryDto) {
    const start = toDay(from)
    const end = toDay(to)
    const days = (end.getTime() - start.getTime()) / DAY_MS
    if (days < 0 || days > MAX_RANGE_DAYS)
      throw new BadRequestException(
        `Range must be 0–${MAX_RANGE_DAYS} days, from ≤ to`,
      )
    return this.prisma.plannerTask.findMany({
      where: {
        userId,
        OR: [{ date: { gte: start, lte: end } }, { date: null }],
      },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    })
  }

  /** Keyword, filters, sort and pages from `plannerListSpec`, only the user's own tasks. */
  async list(userId: string, query: ListQuery) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.PlannerTaskWhereInput,
      Prisma.PlannerTaskOrderByWithRelationInput
    >(plannerListSpec, query)
    const scoped = { ...where, userId }
    const [items, total] = await Promise.all([
      this.prisma.plannerTask.findMany({ where: scoped, ...args }),
      this.prisma.plannerTask.count({ where: scoped }),
    ])
    return paginated(items, total, query)
  }

  async create(
    userId: string,
    { date, position, ...data }: CreatePlannerTaskDto,
  ): Promise<PlannerTask> {
    const status = data.status ?? 'TODO'
    const task = await this.prisma.plannerTask.create({
      data: {
        ...data,
        userId,
        status,
        date: day(date),
        position: position ?? (await this.endOf(userId, status)),
        completedAt: status === 'DONE' ? new Date() : null,
      },
    })
    await this.record(userId, task, 'CREATED', null, snapshot(task))
    return task
  }

  /** A copy in "Cần làm", titled "… (bản sao)". Another user's id is a 404. */
  async duplicate(userId: string, id: string): Promise<PlannerTask> {
    const source = await this.prisma.plannerTask.findUniqueOrThrow({
      where: { id, userId },
    })
    const suffix = ' (bản sao)'
    return this.create(userId, {
      title: source.title.slice(0, 200 - suffix.length) + suffix,
      note: source.note,
      priority: source.priority,
      date: source.date?.toISOString().slice(0, 10) ?? null,
      startMinute: source.startMinute,
      durationMinutes: source.durationMinutes,
      color: source.color,
    })
  }

  /**
   * Another user's id is a 404 (P2025), like a missing one. Moving to DONE stamps `completedAt`
   * (kept when it was done already, e.g. a reorder in the DONE column); leaving DONE clears it.
   * The row is locked between the read and the write, so two PATCHes at once log true diffs.
   */
  async update(
    userId: string,
    id: string,
    { date, ...data }: UpdatePlannerTaskDto,
  ): Promise<PlannerTask> {
    const [before, task, at] = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM planner_tasks WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`
      const before = await tx.plannerTask.findUniqueOrThrow({
        where: { id, userId },
      })
      const completedAt =
        data.status &&
        (data.status === 'DONE' ? (before.completedAt ?? new Date()) : null)
      const task = await tx.plannerTask.update({
        where: { id, userId },
        data: { ...data, date: day(date), completedAt },
      })
      // Stamped under the lock, so the log keeps the order the writes happened in
      return [before, task, new Date()] as const
    })
    const was = snapshot(before)
    const now = snapshot(task)
    const changed = FIELDS.filter((field) => was[field] !== now[field])
    if (!isNoise(changed))
      await this.record(
        userId,
        task,
        'UPDATED',
        snapshot(before, changed),
        snapshot(task, changed),
        at,
      )
    return task
  }

  async remove(userId: string, id: string): Promise<void> {
    const task = await this.prisma.plannerTask.findUniqueOrThrow({
      where: { id, userId },
    })
    await this.prisma.plannerTask.delete({ where: { id, userId } })
    await this.record(userId, task, 'DELETED', snapshot(task), null)
  }

  /** Newest first; only the user's own entries. */
  async activity(userId: string, query: ListQuery) {
    const { where, ...args } = toPrismaListArgs<
      Prisma.PlannerActivityWhereInput,
      Prisma.PlannerActivityOrderByWithRelationInput
    >(activityListSpec, query)
    const scoped = { ...where, userId }
    const [items, total] = await Promise.all([
      this.prisma.plannerActivity.findMany({ where: scoped, ...args }),
      this.prisma.plannerActivity.count({ where: scoped }),
    ])
    return paginated(items, total, query)
  }

  /**
   * Put one logged change back: delete what was created, restore the fields an update changed,
   * recreate what was deleted. An entry is undone once (409 after that): the entry is claimed
   * first, in the same transaction as the task write, so of two undos at once only one runs.
   */
  async undo(userId: string, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const { count: claimed } = await tx.plannerActivity.updateMany({
        where: { id, userId, undoneAt: null },
        data: { undoneAt: new Date() },
      })
      const entry = await tx.plannerActivity.findUniqueOrThrow({
        where: { id, userId },
      })
      if (!claimed) throw new ConflictException('Already undone')
      const taskId = entry.taskId
      if (!taskId) throw new NotFoundException('The task is gone')
      const before = entry.before as Snapshot | null
      if (entry.action === 'CREATED') {
        const { count } = await tx.plannerTask.deleteMany({
          where: { id: taskId, userId },
        })
        if (!count) throw new NotFoundException('The task is gone')
      } else if (entry.action === 'UPDATED') {
        const { count } = await tx.plannerTask.updateMany({
          where: { id: taskId, userId },
          data: fromSnapshot(before ?? {}),
        })
        if (!count) throw new NotFoundException('The task is gone')
      } else {
        if (!before) throw new NotFoundException('Nothing to restore')
        await tx.plannerTask.create({
          data: {
            ...(fromSnapshot(before) as Prisma.PlannerTaskUncheckedCreateInput),
            id: taskId,
            userId,
          },
        })
      }
      return entry
    })
  }

  /** The log never fails a write that already happened. */
  private async record(
    userId: string,
    task: Pick<PlannerTask, 'id' | 'title'>,
    action: PlannerActivityAction,
    before: Snapshot | null,
    after: Snapshot | null,
    at?: Date,
  ) {
    try {
      await this.prisma.plannerActivity.create({
        data: {
          createdAt: at,
          userId,
          taskId: task.id,
          title: task.title,
          action,
          before: before ?? undefined,
          after: after ?? undefined,
        },
      })
    } catch (error) {
      this.logger.warn(`Could not log planner activity: ${String(error)}`)
    }
  }

  /** Position after the last card of a column. */
  private async endOf(userId: string, status: PlannerTask['status']) {
    const last = await this.prisma.plannerTask.findFirst({
      where: { userId, status },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    return (last?.position ?? 0) + 1
  }
}
