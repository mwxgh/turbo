import { Test } from '@nestjs/testing'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PrismaService } from '@repo/db/nest'

import { PlannerService } from './planner.service'

const userId = '11111111-1111-4111-8111-111111111111'
const id = '22222222-2222-4222-8222-222222222222'

describe('PlannerService', () => {
  let service: PlannerService
  const prisma = {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    plannerTask: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    plannerActivity: {
      findMany: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  }
  const stored = {
    id,
    userId,
    title: 'Plan',
    note: null,
    status: 'TODO',
    priority: 'MEDIUM',
    date: new Date('2026-11-24T00:00:00Z'),
    startMinute: null,
    durationMinutes: 60,
    color: 'sky',
    position: 1,
    repeat: null,
    completedAt: null,
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    prisma.plannerTask.create.mockResolvedValue(stored)
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValue(stored)
    prisma.plannerTask.update.mockResolvedValue(stored)
    prisma.plannerTask.deleteMany.mockResolvedValue({ count: 1 })
    prisma.plannerTask.updateMany.mockResolvedValue({ count: 1 })
    prisma.plannerActivity.updateMany.mockResolvedValue({ count: 1 })
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => unknown) => run(prisma),
    )
    const moduleRef = await Test.createTestingModule({
      providers: [PlannerService, { provide: PrismaService, useValue: prisma }],
    }).compile()
    service = moduleRef.get(PlannerService)
  })

  it('lists only the user’s own tasks with the list spec', async () => {
    prisma.plannerTask.findMany.mockResolvedValue([])
    prisma.plannerTask.count.mockResolvedValue(0)
    await service.list(userId, {
      page: 1,
      pageSize: 10,
      keyword: 'review',
      filter: { status: 'DONE' },
    })
    const where = prisma.plannerTask.findMany.mock.calls[0]![0].where
    expect(where).toMatchObject({ userId })
    expect(JSON.stringify(where)).toContain('DONE')
    expect(prisma.plannerTask.count).toHaveBeenCalledWith({ where })
  })

  it('puts every open task on the board, and the ones done in the last 14 days', async () => {
    prisma.plannerTask.findMany.mockResolvedValueOnce([])
    await service.board(userId, new Date('2026-12-15T00:00:00Z'))
    expect(prisma.plannerTask.findMany).toHaveBeenCalledWith({
      where: {
        userId,
        OR: [
          { status: { not: 'DONE' } },
          { completedAt: { gte: new Date('2026-12-01T00:00:00Z') } },
        ],
      },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    })
  })

  it('loads the dated tasks of the range plus the backlog', async () => {
    prisma.plannerTask.findMany.mockResolvedValue([])
    await service.findRange(userId, { from: '2026-11-01', to: '2026-11-30' })
    expect(prisma.plannerTask.findMany).toHaveBeenCalledWith({
      where: {
        userId,
        OR: [
          {
            date: {
              gte: new Date('2026-11-01T00:00:00Z'),
              lte: new Date('2026-11-30T00:00:00Z'),
            },
          },
          { date: null },
        ],
      },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    })
  })

  it.each([
    ['2026-11-30', '2026-11-01'],
    ['2026-01-01', '2026-06-01'],
  ])('rejects the range %s → %s', async (from, to) => {
    await expect(service.findRange(userId, { from, to })).rejects.toThrow(
      'Range must be',
    )
    expect(prisma.plannerTask.findMany).not.toHaveBeenCalled()
  })

  it('creates at the end of its column with the day as a date', async () => {
    prisma.plannerTask.findFirst.mockResolvedValue({ position: 4 })
    await service.create(userId, {
      title: 'Plan',
      status: 'DOING',
      date: '2026-11-24',
    })
    expect(prisma.plannerTask.findFirst).toHaveBeenCalledWith({
      where: { userId, status: 'DOING' },
      orderBy: { position: 'desc' },
      select: { position: true },
    })
    expect(prisma.plannerTask.create).toHaveBeenCalledWith({
      data: {
        title: 'Plan',
        userId,
        status: 'DOING',
        date: new Date('2026-11-24T00:00:00Z'),
        position: 5,
        completedAt: null,
      },
    })
  })

  it('keeps a given position and defaults to TODO in the backlog', async () => {
    await service.create(userId, { title: 'Later', position: 0.5 })
    expect(prisma.plannerTask.findFirst).not.toHaveBeenCalled()
    expect(prisma.plannerTask.create).toHaveBeenCalledWith({
      data: {
        title: 'Later',
        userId,
        status: 'TODO',
        date: undefined,
        position: 0.5,
        completedAt: null,
      },
    })
  })

  it('stamps a task created as done', async () => {
    await service.create(userId, { title: 'Done', status: 'DONE', position: 1 })
    expect(prisma.plannerTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ completedAt: expect.any(Date) }),
    })
  })

  it('stamps completedAt on DONE, keeps an old stamp and clears it on leaving DONE', async () => {
    const before = Date.now()
    await service.update(userId, id, { status: 'DONE' })
    const stamp = prisma.plannerTask.update.mock.lastCall?.[0] as {
      data: { completedAt: Date }
    }
    expect(stamp.data.completedAt.getTime()).toBeGreaterThanOrEqual(before)

    const old = new Date('2026-11-20T03:00:00Z')
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValueOnce({
      ...stored,
      completedAt: old,
    })
    await service.update(userId, id, { status: 'DONE', position: 2 })
    expect(prisma.plannerTask.update).toHaveBeenLastCalledWith({
      where: { id, userId },
      data: { status: 'DONE', position: 2, date: undefined, completedAt: old },
    })

    await service.update(userId, id, { status: 'TODO' })
    expect(prisma.plannerTask.update).toHaveBeenLastCalledWith({
      where: { id, userId },
      data: { status: 'TODO', date: undefined, completedAt: null },
    })

    await service.update(userId, id, { title: 'Renamed' })
    expect(prisma.plannerTask.update).toHaveBeenLastCalledWith({
      where: { id, userId },
      data: { title: 'Renamed', date: undefined, completedAt: undefined },
    })
  })

  it('locks the row while it reads the old values and writes the new ones', async () => {
    await service.update(userId, id, { title: 'Renamed' })
    expect(prisma.$transaction).toHaveBeenCalledOnce()
    expect(prisma.$queryRaw).toHaveBeenCalledBefore(
      prisma.plannerTask.findUniqueOrThrow,
    )
    expect(String(prisma.$queryRaw.mock.calls[0]![0])).toContain('FOR UPDATE')
  })

  it('done the first time, a repeating task hands its rule to a new one on its next day', async () => {
    const weekly = { ...stored, repeat: 'WEEKLY' }
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValueOnce(weekly)
    prisma.plannerTask.update.mockResolvedValueOnce({
      ...weekly,
      status: 'DONE',
      repeat: null,
    })
    prisma.plannerTask.findFirst.mockResolvedValueOnce({ position: 4 })
    // Done on its own day (24/11)
    await service.update(
      userId,
      id,
      { status: 'DONE' },
      new Date('2026-11-24T03:00:00Z'),
    )
    expect(prisma.plannerTask.update.mock.lastCall?.[0].data).toMatchObject({
      status: 'DONE',
      repeat: null,
    })
    expect(prisma.plannerTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        title: 'Plan',
        repeat: 'WEEKLY',
        position: 5,
        date: new Date('2026-12-01T00:00:00Z'),
      }) as unknown,
    })
    // The new task is in the log, so it can be undone too
    expect(prisma.plannerActivity.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ action: 'CREATED' }) as unknown,
    })

    // Done before (reopened, done again): no second copy
    prisma.plannerTask.create.mockClear()
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValueOnce({
      ...weekly,
      completedAt: new Date(),
    })
    await service.update(userId, id, { status: 'DONE' })
    expect(prisma.plannerTask.create).not.toHaveBeenCalled()
  })

  it('a repeating task done late comes back after today, not overdue', async () => {
    const weekly = { ...stored, repeat: 'WEEKLY' }
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValueOnce(weekly)
    prisma.plannerTask.update.mockResolvedValueOnce({ ...weekly, repeat: null })
    // Dated 24/11, done on 10/12
    await service.update(
      userId,
      id,
      { status: 'DONE' },
      new Date('2026-12-10T03:00:00Z'),
    )
    expect(prisma.plannerTask.create.mock.lastCall?.[0].data.date).toEqual(
      new Date('2026-12-15T00:00:00Z'),
    )
  })

  it('a repeating task without a day comes back after today', async () => {
    const daily = { ...stored, date: null, repeat: 'DAILY' }
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValueOnce(daily)
    prisma.plannerTask.update.mockResolvedValueOnce({ ...daily, repeat: null })
    // 23:30 on 31/12 in Vietnam
    await service.update(
      userId,
      id,
      { status: 'DONE' },
      new Date('2026-12-31T16:30:00Z'),
    )
    expect(prisma.plannerTask.create.mock.lastCall?.[0].data.date).toEqual(
      new Date('2027-01-01T00:00:00Z'),
    )
  })

  it('rolls the unfinished tasks of past days over to today', async () => {
    prisma.plannerTask.findMany.mockResolvedValueOnce([
      { id, title: 'Plan', date: new Date('2026-11-24T00:00:00Z') },
      { id: 'b', title: 'Call', date: new Date('2026-12-01T00:00:00Z') },
    ])
    const now = new Date('2026-12-05T03:00:00Z')
    const where = {
      userId,
      status: { not: 'DONE' },
      date: { lt: new Date('2026-12-05T00:00:00Z') },
    }
    await expect(service.rollOver(userId, now)).resolves.toEqual({ moved: 2 })
    expect(prisma.plannerTask.updateMany).toHaveBeenCalledWith({
      where: { ...where, id: { in: [id, 'b'] } },
      data: { date: new Date('2026-12-05T00:00:00Z') },
    })
    expect(prisma.plannerTask.update).not.toHaveBeenCalled()
    // Each move is logged with its old day, so undo puts it back
    expect(prisma.plannerActivity.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          taskId: id,
          action: 'UPDATED',
          before: { date: '2026-11-24' },
          after: { date: '2026-12-05' },
        }),
        expect.objectContaining({
          taskId: 'b',
          before: { date: '2026-12-01' },
        }),
      ],
    })
  })

  it('does nothing when no task is overdue', async () => {
    prisma.plannerTask.findMany.mockResolvedValueOnce([])
    await expect(service.rollOver(userId)).resolves.toEqual({ moved: 0 })
    expect(prisma.plannerTask.updateMany).not.toHaveBeenCalled()
  })

  it('updates and deletes only the owner’s task', async () => {
    await service.update(userId, id, { date: null, status: 'TODO' })
    expect(prisma.plannerTask.update).toHaveBeenCalledWith({
      where: { id, userId },
      data: { status: 'TODO', date: null, completedAt: null },
    })
    await service.remove(userId, id)
    expect(prisma.plannerTask.delete).toHaveBeenCalledWith({
      where: { id, userId },
    })
  })

  describe('activity log', () => {
    it('logs a create with the whole snapshot', async () => {
      await service.create(userId, { title: 'Plan' })
      expect(prisma.plannerActivity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId,
          taskId: id,
          action: 'CREATED',
          title: 'Plan',
          after: expect.objectContaining({ date: '2026-11-24' }),
        }),
      })
    })

    it('logs only the fields an update changed', async () => {
      prisma.plannerTask.update.mockResolvedValue({
        ...stored,
        status: 'DONE',
        completedAt: new Date('2026-11-24T05:00:00Z'),
      })
      await service.update(userId, id, { status: 'DONE' })
      expect(prisma.plannerActivity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'UPDATED',
          before: { status: 'TODO', completedAt: null },
          after: { status: 'DONE', completedAt: '2026-11-24T05:00:00.000Z' },
        }),
      })
    })

    it('does not log a board reorder (position only) or a no-op', async () => {
      prisma.plannerTask.update.mockResolvedValue({ ...stored, position: 2 })
      await service.update(userId, id, { position: 2 })
      await service.update(userId, id, {})
      expect(prisma.plannerActivity.create).not.toHaveBeenCalled()
    })

    it('logs a delete with the snapshot to restore', async () => {
      await service.remove(userId, id)
      expect(prisma.plannerActivity.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'DELETED',
          before: expect.objectContaining({ title: 'Plan' }),
        }),
      })
    })

    it('still saves the task when the log cannot be written', async () => {
      prisma.plannerActivity.create.mockRejectedValue(new Error('down'))
      await expect(service.create(userId, { title: 'Plan' })).resolves.toBe(
        stored,
      )
    })
  })

  it('duplicates a task as a copy in "Cần làm"', async () => {
    prisma.plannerTask.findUniqueOrThrow.mockResolvedValue({
      ...stored,
      status: 'DONE',
    })
    prisma.plannerTask.findFirst.mockResolvedValue({ position: 2 })
    await service.duplicate(userId, id)
    expect(prisma.plannerTask.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Plan (bản sao)',
        status: 'TODO',
        userId,
        date: new Date('2026-11-24T00:00:00Z'),
        position: 3,
      }),
    })
  })

  describe('undo', () => {
    const entry = (patch: object) => ({
      id: 'e1',
      userId,
      taskId: id,
      undoneAt: null,
      before: null,
      after: null,
      ...patch,
    })

    it('puts back what an update changed, the done stamp included', async () => {
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({
          action: 'UPDATED',
          before: { status: 'TODO', date: null, completedAt: null },
        }),
      )
      await service.undo(userId, 'e1')
      expect(prisma.plannerTask.updateMany).toHaveBeenCalledWith({
        where: { id, userId },
        data: { status: 'TODO', date: null, completedAt: null },
      })
      expect(prisma.plannerActivity.updateMany).toHaveBeenCalledWith({
        where: { id: 'e1', userId, undoneAt: null },
        data: { undoneAt: expect.any(Date) },
      })
    })

    it('keeps the rule on the new task when the finish of a repeating task is undone', async () => {
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({
          action: 'UPDATED',
          before: { status: 'TODO', repeat: 'WEEKLY', completedAt: null },
          after: {
            status: 'DONE',
            repeat: null,
            completedAt: '2026-11-24T05:00:00.000Z',
          },
        }),
      )
      await service.undo(userId, 'e1')
      expect(prisma.plannerTask.updateMany).toHaveBeenCalledWith({
        where: { id, userId },
        data: { status: 'TODO', completedAt: null },
      })
    })

    it('puts back a repeat rule the user changed by hand', async () => {
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({
          action: 'UPDATED',
          before: { repeat: 'WEEKLY' },
          after: { repeat: null },
        }),
      )
      await service.undo(userId, 'e1')
      expect(prisma.plannerTask.updateMany).toHaveBeenCalledWith({
        where: { id, userId },
        data: { repeat: 'WEEKLY' },
      })
    })

    it('deletes what was created and recreates what was deleted', async () => {
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({ action: 'CREATED' }),
      )
      await service.undo(userId, 'e1')
      expect(prisma.plannerTask.deleteMany).toHaveBeenCalledWith({
        where: { id, userId },
      })

      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({
          action: 'DELETED',
          before: {
            title: 'Plan',
            date: '2026-11-24',
            status: 'DONE',
            completedAt: '2026-11-24T05:00:00.000Z',
          },
        }),
      )
      await service.undo(userId, 'e1')
      expect(prisma.plannerTask.create).toHaveBeenCalledWith({
        data: {
          title: 'Plan',
          date: new Date('2026-11-24T00:00:00Z'),
          status: 'DONE',
          completedAt: new Date('2026-11-24T05:00:00Z'),
          id,
          userId,
        },
      })
    })

    it('refuses to undo twice, or when the task is gone', async () => {
      prisma.plannerActivity.updateMany.mockResolvedValueOnce({ count: 0 })
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({ action: 'UPDATED', undoneAt: new Date() }),
      )
      await expect(service.undo(userId, 'e1')).rejects.toThrow('Already undone')
      expect(prisma.plannerTask.updateMany).not.toHaveBeenCalled()
      prisma.plannerActivity.findUniqueOrThrow.mockResolvedValue(
        entry({ action: 'UPDATED', before: { status: 'TODO' } }),
      )
      prisma.plannerTask.updateMany.mockResolvedValue({ count: 0 })
      await expect(service.undo(userId, 'e1')).rejects.toThrow('gone')
    })
  })
})
