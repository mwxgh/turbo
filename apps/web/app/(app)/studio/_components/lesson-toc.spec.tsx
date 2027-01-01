import { describe, expect, it } from 'vitest'

import { lessonHeadings } from './lesson-toc'

describe('lessonHeadings', () => {
  it('reads # to ### outside code fences, without inline marks', () => {
    const md = [
      '# Mở đầu',
      'chữ',
      '```bash',
      '# không phải tiêu đề',
      '~~~',
      '```',
      '## Dùng `T`',
      '### Chi tiết **nhỏ**',
      '#### bỏ qua',
    ].join('\n')
    expect(lessonHeadings(md)).toEqual([
      { level: 2, text: 'Mở đầu' },
      { level: 2, text: 'Dùng T' },
      { level: 3, text: 'Chi tiết nhỏ' },
    ])
  })
})
