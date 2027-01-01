import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { findLanguage } from '@/lib/lingo'

import { CoursePicker, LanguagePicker } from './course-picker'

const TOEIC = {
  code: 'TOEIC_LR',
  name: 'TOEIC L&R',
  kind: 'EXAM' as const,
  language: 'en',
  available: true,
}
const EXAMS = [
  TOEIC,
  {
    code: 'IELTS_AC',
    name: 'IELTS',
    kind: 'EXAM' as const,
    language: 'en',
    available: false,
  },
  {
    code: 'JLPT',
    name: 'JLPT',
    kind: 'EXAM' as const,
    language: 'ja',
    available: false,
  },
]

describe('LanguagePicker', () => {
  it('links every language to its courses', () => {
    render(<LanguagePicker exams={EXAMS} />)
    expect(
      screen.getByRole('link', { name: /Tiếng Anh.*1 khoá đang mở/ }),
    ).toHaveAttribute('href', '/lingo?lang=en')
    expect(
      screen.getByRole('link', { name: /Tiếng Trung.*Đang chuẩn bị/ }),
    ).toHaveAttribute('href', '/lingo?lang=zh')
    expect(
      screen.getByRole('link', { name: /Tiếng Nhật.*Đang chuẩn bị/ }),
    ).toHaveAttribute('href', '/lingo?lang=ja')
    expect(screen.queryByRole('link', { name: /Học tiếp/ })).toBeNull()
  })

  it('offers the last course to a returning learner', () => {
    render(<LanguagePicker exams={EXAMS} last={TOEIC} />)
    expect(
      screen.getByRole('link', { name: 'Học tiếp: TOEIC L&R' }),
    ).toHaveAttribute('href', '/lingo?exam=TOEIC_LR')
  })
})

describe('CoursePicker', () => {
  it('opens ready courses only, of the chosen language', () => {
    render(<CoursePicker language={findLanguage('en')!} exams={EXAMS} />)
    expect(screen.getByRole('link', { name: 'TOEIC L&R' })).toHaveAttribute(
      'href',
      '/lingo?exam=TOEIC_LR',
    )
    expect(screen.getByText('IELTS')).toBeVisible()
    expect(screen.queryByRole('link', { name: /IELTS/ })).toBeNull()
    expect(screen.queryByText('JLPT')).toBeNull()
  })

  it('lets admins prepare a course that is not open yet', () => {
    render(<CoursePicker language={findLanguage('en')!} exams={EXAMS} admin />)
    expect(screen.getByRole('link', { name: /IELTS/ })).toHaveAttribute(
      'href',
      '/lingo/IELTS_AC/teach',
    )
  })
})
