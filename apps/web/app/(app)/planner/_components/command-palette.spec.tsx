import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CommandPalette } from './command-palette'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

describe('CommandPalette', () => {
  beforeEach(() => push.mockClear())

  it('opens with Ctrl+K and goes to the chosen page', async () => {
    render(<CommandPalette />)
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    await userEvent.type(screen.getByRole('textbox'), 'nhin lai')
    await userEvent.keyboard('{Enter}')
    expect(push).toHaveBeenCalledWith('/planner/review')
  })

  it('searches the tasks for free text', async () => {
    render(<CommandPalette />)
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    await userEvent.type(screen.getByRole('textbox'), 'xyz')
    await userEvent.keyboard('{Enter}')
    expect(push).toHaveBeenCalledWith('/planner/all?view=list&keyword=xyz')
  })

  it('uses single keys only when not typing', () => {
    render(
      <>
        <input aria-label="field" />
        <CommandPalette />
      </>,
    )
    fireEvent.keyDown(screen.getByLabelText('field'), { key: 'n' })
    expect(push).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 'n' })
    expect(push).toHaveBeenCalledWith('/planner#them-viec')
  })

  it('stays quiet inside a menu, a confirmation or while composing', () => {
    render(
      <>
        <div role="menu">
          <button>row action</button>
        </div>
        <div role="alertdialog">
          <button>confirm</button>
        </div>
        <CommandPalette />
      </>,
    )
    fireEvent.keyDown(screen.getByText('row action'), { key: 'n' })
    fireEvent.keyDown(screen.getByText('confirm'), { key: '2' })
    fireEvent.keyDown(document.body, { key: 'n', isComposing: true })
    expect(push).not.toHaveBeenCalled()
  })
})
