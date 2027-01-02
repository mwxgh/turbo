import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { speak } from '@/lib/speech'

import { Markdown } from './markdown'

vi.mock('@/lib/speech', () => ({ speak: vi.fn() }))

describe('Markdown', () => {
  it('reads a say: link aloud instead of following it', async () => {
    render(
      <Markdown>{'Nghe [sheep /ʃiːp/](say:sheep) và [ship](say:)'}</Markdown>,
    )
    await userEvent.click(screen.getByRole('button', { name: /sheep/ }))
    expect(speak).toHaveBeenLastCalledWith(
      [{ speaker: 'W', accent: 'US', text: 'sheep' }],
      expect.any(Function),
    )
    await userEvent.click(screen.getByRole('button', { name: /ship/ }))
    expect(speak).toHaveBeenLastCalledWith(
      [expect.objectContaining({ text: 'ship' })],
      expect.any(Function),
    )
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('still drops unsafe link targets', () => {
    render(<Markdown>{'[x](javascript:alert(1))'}</Markdown>)
    expect(screen.getByText('x')).not.toHaveAttribute(
      'href',
      expect.stringContaining('javascript'),
    )
  })
})
