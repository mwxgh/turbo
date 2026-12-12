import { act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { toast } from '@repo/ui/components/sonner'

import type { AgendaItem } from '@/lib/queries/planner'
import { plannerAgendaQueryOptions } from '@/lib/queries/planner'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { TODAY_DELAY_MS, TODAY_SHOWN_KEY, TodayToasts } from './today-toasts'

vi.mock('@repo/ui/components/sonner', () => ({
  toast: Object.assign(vi.fn(), { dismiss: vi.fn() }),
}))
const toastMock = vi.mocked(toast)

const item = (key: string, done = false): AgendaItem => ({
  app: 'planner',
  key,
  title: key,
  short: key,
  href: '/planner',
  done,
})

function renderToasts(items: AgendaItem[]) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(plannerAgendaQueryOptions().queryKey, items)
  renderWithQuery(<TodayToasts />, queryClient)
  act(() => {
    vi.advanceTimersByTime(TODAY_DELAY_MS)
  })
}

type Options = { onDismiss: () => void }
const optionsOf = (call: number) => toastMock.mock.calls[call]![1] as Options

describe('TodayToasts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    sessionStorage.clear()
    localStorage.clear()
  })

  afterEach(() => vi.useRealTimers())

  it('waits 10 s, then shows one 15 s toast per open item, once per sign-in', () => {
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(plannerAgendaQueryOptions().queryKey, [
      item('planner:tasks'),
      item('lingo:review', true),
    ])
    renderWithQuery(<TodayToasts />, queryClient)
    act(() => {
      vi.advanceTimersByTime(TODAY_DELAY_MS - 1)
    })
    expect(toastMock).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(toastMock).toHaveBeenCalledTimes(1)
    expect(toastMock.mock.calls[0]![1]).toMatchObject({
      id: 'today:planner:tasks',
      position: 'bottom-right',
      duration: 15_000,
      closeButton: true,
      description: 'Hôm nay · Planner',
    })

    renderToasts([item('planner:tasks')])
    expect(toastMock).toHaveBeenCalledTimes(1)
  })

  it('skips an item closed with × today, shows the rest at the next sign-in', () => {
    renderToasts([item('planner:tasks'), item('lingo:review')])
    act(() => optionsOf(0).onDismiss())

    sessionStorage.removeItem(TODAY_SHOWN_KEY)
    vi.clearAllMocks()
    renderToasts([item('planner:tasks'), item('lingo:review')])
    expect(toastMock).toHaveBeenCalledTimes(1)
    expect(toastMock.mock.calls[0]![1]).toMatchObject({
      id: 'today:lingo:review',
    })
  })

  it('forgets yesterday’s dismissals', () => {
    localStorage.setItem(
      'today-toasts-dismissed',
      JSON.stringify({ day: '2000-01-01', keys: ['planner:tasks'] }),
    )
    renderToasts([item('planner:tasks')])
    expect(toastMock).toHaveBeenCalledTimes(1)
  })
})
