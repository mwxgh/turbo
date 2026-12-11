import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { Me } from '@repo/types'

import { UserAvatar } from './user-avatar'

const user = { id: 'u1', name: 'Mai Anh', avatarUrl: null } as Me

describe('UserAvatar', () => {
  it('shows the initials when there is no photo', () => {
    const { container } = render(<UserAvatar user={user} />)
    expect(container.textContent).toBe('MA')
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows the photo as decoration (the name is beside it)', () => {
    render(
      <UserAvatar user={{ ...user, avatarUrl: 'https://files.test/a.png' }} />,
    )
    const img = screen.getByRole('presentation')
    expect(img).toHaveAttribute('src', 'https://files.test/a.png')
    expect(img).toHaveAttribute('alt', '')
  })
})
