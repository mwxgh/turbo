import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { attachMedia } from './content-media'

describe('attachMedia', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lingo-media-'))
  writeFileSync(join(dir, 'q1.mp3'), 'sound')
  writeFileSync(join(dir, 'copy.mp3'), 'sound')
  writeFileSync(join(dir, 'p1.jpg'), 'photo')

  it('replaces local paths with hash keys, one file per content', () => {
    const lingo = {
      items: { P2: [{ audio: 'q1.mp3' }] },
      tests: [
        {
          title: 'T',
          items: {
            P1: [{ image: 'p1.jpg', audio: 'copy.mp3' }],
            P5: [{ text: 'no media' }],
          },
        },
      ],
    }
    const { files, problems } = attachMedia(lingo, dir)

    expect(problems).toEqual([])
    const audio = lingo.items.P2[0]!.audio
    expect(audio).toMatch(/^uploads\/lingo\/[0-9a-f]{64}\.mp3$/)
    // Same bytes → same key: uploaded once
    expect(lingo.tests[0]!.items.P1[0]!.audio).toBe(audio)
    expect(lingo.tests[0]!.items.P1[0]!.image).toMatch(/\.jpg$/)
    expect(files.map((f) => f.contentType).sort()).toEqual([
      'audio/mpeg',
      'image/jpeg',
    ])
  })

  it('keeps storage keys and reports missing or unknown files', () => {
    const lingo = {
      items: {
        P1: [
          { image: 'uploads/2026/11/x/photo.png' },
          { image: 'gone.png' },
          { audio: 'notes.txt' },
        ],
      },
    }
    const { files, problems } = attachMedia(lingo, dir)

    expect(files).toEqual([])
    expect(lingo.items.P1[0]!.image).toBe('uploads/2026/11/x/photo.png')
    expect(problems).toEqual([
      'items P1[1].image: file not found gone.png',
      'items P1[2].audio: unsupported file type notes.txt',
    ])
  })

  it('uploads the audio of a podcast', () => {
    const lingo = { podcasts: [{ audio: 'q1.mp3' }, { audio: 'gone.mp3' }] }
    const { files, problems } = attachMedia(lingo, dir)

    expect(lingo.podcasts[0]!.audio).toMatch(
      /^uploads\/lingo\/[0-9a-f]{64}\.mp3$/,
    )
    expect(files).toHaveLength(1)
    expect(problems).toEqual(['podcasts[1].audio: file not found gone.mp3'])
  })
})
