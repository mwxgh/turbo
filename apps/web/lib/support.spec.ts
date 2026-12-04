import { describe, expect, it } from 'vitest'

import { SUPPORT_URL, supportUrl } from './support'

describe('supportUrl', () => {
  it('links only a Ko-fi page', () => {
    expect(supportUrl()).toBe(SUPPORT_URL)
    expect(supportUrl('https://ko-fi.com/someone')).toBe(
      'https://ko-fi.com/someone',
    )
    expect(supportUrl('')).toBeNull()
    expect(supportUrl('http://ko-fi.com/someone')).toBeNull()
    expect(supportUrl('https://ko-fi.com.evil.io/someone')).toBeNull()
    expect(supportUrl('https://ko-fi.com/someone/../x')).toBeNull()
  })
})
