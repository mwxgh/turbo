import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { SupportCard } from './support-card'

describe('SupportCard', () => {
  it('opens the Ko-fi panel in a dialog, with the page as a fallback', async () => {
    render(<SupportCard url="https://ko-fi.com/someone" />)
    await userEvent.click(screen.getByRole('button', { name: /Support/ }))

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

  it('shows nothing without a link', () => {
    const { container } = render(<SupportCard url={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
