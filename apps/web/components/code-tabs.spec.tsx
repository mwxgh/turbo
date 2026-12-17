import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { Markdown } from './markdown'

const two = [
  '```typescript tab',
  'const a = 1',
  '```',
  '',
  '```go tab',
  'a := 1',
  '```',
].join('\n')

describe('code tabs in Markdown', () => {
  beforeEach(() => localStorage.clear())

  it('groups adjacent fences marked tab and shows one at a time', async () => {
    render(<Markdown>{two}</Markdown>)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'TypeScript',
      'Go',
    ])
    expect(screen.getByRole('tabpanel').textContent).toContain('const a = 1')

    await userEvent.click(screen.getByRole('tab', { name: 'Go' }))
    expect(screen.getByRole('tabpanel').textContent).toContain('a := 1')
    expect(localStorage.getItem('code-tabs-lang')).toBe('go')
  })

  it('opens the language picked before in every group', () => {
    localStorage.setItem('code-tabs-lang', 'go')
    render(<Markdown>{`${two}\n\ntext\n\n${two}`}</Markdown>)
    const panels = screen.getAllByRole('tabpanel')
    expect(panels).toHaveLength(2)
    for (const p of panels) expect(p.textContent).toContain('a := 1')
  })

  it('leaves unmarked or lone fences as plain blocks', () => {
    const md = '```ts\nx\n```\n\n```bash\ny\n```\n\n```go tab\nz\n```'
    const { container } = render(<Markdown>{md}</Markdown>)
    expect(screen.queryByRole('tab')).toBeNull()
    expect(container.querySelectorAll('pre')).toHaveLength(3)
  })
})
