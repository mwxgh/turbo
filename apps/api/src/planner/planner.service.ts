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
import { type ListQuery, paginated, toDateKey, toDay } from '@repo/utils'

import type {
  CreatePlannerTaskDto,
  PlannerRangeQueryDto,
  UpdatePlannerTaskDto,
} from './dto/planner-task.dto'
import { activityListSpec, plannerListSpec } from './planner.list-spec'
import { nextRepeatAfter } from './repeat'

/** Widest calendar range one request may load (a month view with its spill-over weeks fits). */
export const MAX_RANGE_DAYS = 62

const DAY_MS = 86_400_000

/** Days a done task stays on the board. */
export const BOARD_DONE_DAYS = 14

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
  'repeat',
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

  /**
   * The board of "Tất cả việc": every unfinished task, whatever its day, plus the ones done in
   * the last `BOARD_DONE_DAYS` days (an old "Hoàn thành" column would only grow).
   */
  async board(userId: string, now = new Date()) {
    return this.prisma.plannerTask.findMany({
      where: {
        userId,
        OR: [
          { status: { not: 'DONE' } },
          {
            completedAt: {
              gte: new Date(now.getTime() - BOARD_DONE_DAYS * DAY_MS),
            },
          },
        ],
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
   * The first time a repeating task is done it hands its rule to a new task on its next day
   * (`nextRepeatAfter` its day, or today when it has none), so reopening and finishing it
   * again creates no second copy. The row is locked between the read and the write, so two
   * PATCHes at once log true diffs.
   */
  async update(
    userId: string,
    id: string,
    { date, ...data }: UpdatePlannerTaskDto,
    now = new Date(),
  ): Promise<PlannerTask> {
    const [before, task, next, at] = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT 1 FROM planner_tasks WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`
        const before = await tx.plannerTask.findUniqueOrThrow({
          where: { id, userId },
        })
        const completedAt =
          data.status &&
          (data.status === 'DONE' ? (before.completedAt ?? now) : null)
        const finishes =
          data.status === 'DONE' && !before.completedAt && before.repeat
        const task = await tx.plannerTask.update({
          where: { id, userId },
          data: {
            ...data,
            date: day(date),
            completedAt,
            ...(finishes && { repeat: null }),
          },
        })
        const next = finishes
          ? await tx.plannerTask.create({
              data: {
                userId,
                title: task.title,
                note: task.note,
                priority: task.priority,
                startMinute: task.startMinute,
                durationMinutes: task.durationMinutes,
                color: task.color,
                repeat: before.repeat,
                position: await this.endOf(userId, 'TODO', tx),
                date: toDay(
                  nextRepeatAfter(
                    before.repeat!,
                    task.date
                      ? task.date.toISOString().slice(0, 10)
                      : toDateKey(now),
                    toDateKey(now),
                  ),
                ),
              },
            })
          : null
        // Stamped under the lock, so the log keeps the order the writes happened in
        return [before, task, next, new Date()] as const
      },
    )
    const was = snapshot(before)
    const changed = FIELDS.filter(
      (field) => was[field] !== snapshot(task)[field],
    )
    if (!isNoise(changed))
      await this.record(
        userId,
        task,
        'UPDATED',
        snapshot(before, changed),
        snapshot(task, changed),
        at,
      )
    if (next) await this.record(userId, next, 'CREATED', null, snapshot(next))
    return task
  }

  /**
   * Every unfinished task dated before today moves to today, each logged (undo puts its day
   * back); returns how many moved. Two queries and one log insert, however many tasks.
   */
  async rollOver(userId: string, now = new Date()): Promise<{ moved: number }> {
    const today = toDateKey(now)
    const where = {
      userId,
      status: { not: 'DONE' as const },
      date: { lt: toDay(today) },
    }
    return this.prisma.$transaction(async (tx) => {
      const overdue = await tx.plannerTask.findMany({
        where,
        select: { id: true, title: true, date: true },
      })
      if (!overdue.length) return { moved: 0 }
      await tx.plannerTask.updateMany({
        where: { ...where, id: { in: overdue.map((task) => task.id) } },
        data: { date: toDay(today) },
      })
      await tx.plannerActivity.createMany({
        data: overdue.map((task) => ({
          userId,
          taskId: task.id,
          title: task.title,
          action: 'UPDATED' as const,
          before: { date: task.date!.toISOString().slice(0, 10) },
          after: { date: today },
        })),
      })
      return { moved: overdue.length }
    })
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
        const after = entry.after as Snapshot | null
        // Finishing a repeating task handed its rule to a new task (logged on its own): undoing
        // the finish leaves the rule there, or finishing again would start a second chain
        const handedOff =
          before?.repeat && after?.status === 'DONE' && after.repeat === null
        const { repeat: _repeat, ...rest } = before ?? {}
        const { count } = await tx.plannerTask.updateMany({
          where: { id: taskId, userId },
          data: fromSnapshot(handedOff ? rest : (before ?? {})),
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
  private async endOf(
    userId: string,
    status: PlannerTask['status'],
    db: Pick<PrismaService, 'plannerTask'> = this.prisma,
  ) {
    const last = await db.plannerTask.findFirst({
      where: { userId, status },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    return (last?.position ?? 0) + 1
  }
}
