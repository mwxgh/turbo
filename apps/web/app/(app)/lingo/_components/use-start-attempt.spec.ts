import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useStartAttempt } from './use-start-attempt'

const { push, startAttempt, error } = vi.hoisted(() => ({
  push: vi.fn(),
  startAttempt: vi.fn(),
  error: vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/lingo-actions', () => ({ startAttempt }))
vi.mock('@repo/ui/components/sonner', () => ({ toast: { error } }))

describe('useStartAttempt', () => {
  beforeEach(() => vi.clearAllMocks())

  it('opens the room and stays pending while it loads', async () => {
    startAttempt.mockResolvedValue({ data: { id: 'a1' } })
    const { result } = renderHook(() => useStartAttempt())
    await act(() => result.current.start({ exam: 'TOEIC_LR' }))
    expect(push).toHaveBeenCalledWith('/lingo/attempts/a1/take')
    expect(result.current.pending).toBe('start')
  })

  it('toasts and frees the button when the server is unreachable', async () => {
    startAttempt.mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useStartAttempt())
    await act(() => result.current.start({ exam: 'TOEIC_LR' }))
    expect(error).toHaveBeenCalledWith('Không kết nối được máy chủ')
    expect(result.current.pending).toBeUndefined()
  })
})
