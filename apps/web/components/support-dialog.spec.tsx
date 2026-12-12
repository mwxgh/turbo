import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SupportDialog } from './support-dialog'

describe('SupportDialog', () => {
  it('shows the Ko-fi panel, with the page as a fallback', async () => {
    render(
      <SupportDialog
        url="https://ko-fi.com/someone"
        open
        onOpenChange={() => undefined}
      />,
    )
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAccessibleName('Buy me a coffee')
    expect(screen.getByTitle('Ko-fi donation panel')).toHaveAttribute(
      'src',
      'https://ko-fi.com/someone/?hidefeed=true&widget=true&embed=true&preview=true',
    )
    const link = screen.getByRole('link', { name: /Open on Ko-fi/ })
    expect(link).toHaveAttribute('href', 'https://ko-fi.com/someone')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})
