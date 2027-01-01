import { Logger } from '@nestjs/common'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { Redis } from '@repo/infra/redis'

import { JobRunner } from './job-runner.service'

describe('JobRunner', () => {
  const set = vi.fn()
  const hset = vi.fn()
  const runner = new JobRunner({ set, hset } as unknown as Redis)
  let log: ReturnType<typeof vi.spyOn>
  let error: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    hset.mockResolvedValue(1)
    log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {})
    error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {})
    vi.spyOn(Logger.prototype, 'debug').mockImplementation(() => {})
  })

  it('takes the lock of this firing, runs the job and logs its summary', async () => {
    set.mockResolvedValue('OK')
    const job = vi.fn(() => Promise.resolve('3 sent'))
    await expect(runner.run('app.job', job)).resolves.toBe(true)
    expect(set).toHaveBeenCalledWith(
      expect.stringMatching(
        /^schedule:lock:app\.job:\d{4}-\d\d-\d\dT\d\d:\d\d:00\.000Z$/,
      ),
      '1',
      'EX',
      600,
      'NX',
    )
    expect(job).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^app\.job done in \d+ ms: 3 sent$/),
    )
    expect(hset).toHaveBeenCalledWith(
      'schedule:last-runs',
      'app.job',
      expect.stringContaining('"ok":true'),
    )
  })

  it('skips the job when another instance holds the lock', async () => {
    set.mockResolvedValue(null)
    const job = vi.fn(() => Promise.resolve())
    await expect(runner.run('app.job', job)).resolves.toBe(false)
    expect(job).not.toHaveBeenCalled()
  })

  it('logs a failing job and never throws', async () => {
    set.mockResolvedValue('OK')
    await expect(
      runner.run('app.job', () => Promise.reject(new Error('db down'))),
    ).resolves.toBe(false)
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('app.job failed'),
      expect.any(String),
    )
  })

  it('does not run the job when Redis cannot give the lock', async () => {
    set.mockRejectedValue(new Error('ECONNREFUSED'))
    const job = vi.fn(() => Promise.resolve())
    await expect(runner.run('app.job', job)).resolves.toBe(false)
    expect(job).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalled()
    // Recorded as a failed run, so the admin does not keep showing the previous one as fine
    const [, name, record] = hset.mock.calls[0] as [string, string, string]
    expect(name).toBe('app.job')
    expect(JSON.parse(record)).toMatchObject({
      ok: false,
      durationMs: 0,
      error: expect.stringContaining('ECONNREFUSED'),
    })
  })

  it('lets shutdown wait for a running job', async () => {
    set.mockResolvedValue('OK')
    let finish!: () => void
    const job = () => new Promise<void>((resolve) => (finish = resolve))
    const run = runner.run('app.job', job)
    await vi.waitFor(() => expect(finish).toBeDefined())
    let closed = false
    const close = runner.onModuleDestroy().then(() => (closed = true))
    await Promise.resolve()
    expect(closed).toBe(false)
    finish()
    await close
    await expect(run).resolves.toBe(true)
  })
})
