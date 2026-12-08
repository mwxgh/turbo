import { Logger } from '@nestjs/common'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type Job, UnrecoverableError } from '@repo/infra/queue'

import { type JobHandlers, JobProcessor } from './job-processor'

const broadcast = vi.fn()

class TestProcessor extends JobProcessor<'notifications.broadcast'> {
  protected get handlers(): JobHandlers<'notifications.broadcast'> {
    return { 'notifications.broadcast': broadcast }
  }
}

const job = (name: string, attemptsMade = 0) =>
  ({
    id: '7',
    name,
    data: { kind: 'ANNOUNCEMENT', title: 'Hi' },
    attemptsMade,
    opts: { attempts: 3 },
  }) as unknown as Job

describe('JobProcessor', () => {
  const processor = new TestProcessor()
  let log: ReturnType<typeof vi.spyOn>
  let warn: ReturnType<typeof vi.spyOn>
  let error: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {})
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {})
    error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {})
  })

  it('routes the job to its handler by name and logs the summary', async () => {
    broadcast.mockResolvedValue('5 sent')
    await expect(
      processor.process(job('notifications.broadcast')),
    ).resolves.toBe('5 sent')
    expect(broadcast).toHaveBeenCalledWith(
      { kind: 'ANNOUNCEMENT', title: 'Hi' },
      expect.objectContaining({ id: '7' }),
    )
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(
        /^notifications\.broadcast #7 \(attempt 1\/3\) done in \d+ ms: 5 sent$/,
      ),
    )
  })

  it('rethrows for a retry, as a warning until the last attempt', async () => {
    broadcast.mockRejectedValue(new Error('db down'))
    await expect(
      processor.process(job('notifications.broadcast', 0)),
    ).rejects.toThrow('db down')
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('retrying'))
    await expect(
      processor.process(job('notifications.broadcast', 2)),
    ).rejects.toThrow('db down')
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('(attempt 3/3) failed'),
      expect.any(String),
    )
  })

  it('fails a job it has no handler for at once, without retries', async () => {
    await expect(processor.process(job('nope'))).rejects.toBeInstanceOf(
      UnrecoverableError,
    )
  })
})
