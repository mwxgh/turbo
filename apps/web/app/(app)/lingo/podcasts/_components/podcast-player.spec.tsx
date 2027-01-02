import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { type Podcast, podcastQueryOptions } from '@/lib/queries/lingo'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { PodcastPlayer, activeLine, lineWords } from './podcast-player'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

const podcast: Podcast = {
  id: 'hello',
  title: 'Hello',
  series: 'Stories',
  summary: 'Meeting people',
  difficulty: 'EASY',
  sourceUrl: 'https://learningenglish.voanews.com/a/1.html',
  audioUrl: 'https://storage.test/hello.mp3',
  lines: [
    { start: 1, end: 3, text: 'Hello and welcome.', words: [1, 1.5, 2] },
    { start: 3, end: 6, text: 'I am Anna.' },
    { start: 8, end: 10, text: 'Goodbye.' },
  ],
  prev: null,
  next: { id: 'bye', title: 'Bye' },
}

function renderPlayer() {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(
    podcastQueryOptions('EN_BASIC', 'hello').queryKey,
    podcast,
  )
  return renderWithQuery(
    <PodcastPlayer exam="EN_BASIC" id="hello" />,
    queryClient,
  )
}

describe('activeLine', () => {
  it('is the last line started, held through gaps', () => {
    expect(activeLine(podcast.lines, 0)).toBe(-1)
    expect(activeLine(podcast.lines, 1)).toBe(0)
    expect(activeLine(podcast.lines, 4)).toBe(1)
    expect(activeLine(podcast.lines, 7)).toBe(1)
    expect(activeLine(podcast.lines, 99)).toBe(2)
  })
})

describe('lineWords', () => {
  it('lights the words heard so far, or the whole line without word times', () => {
    expect(lineWords(podcast.lines[0]!, 1.6).map((w) => w.lit)).toEqual([
      true,
      true,
      false,
    ])
    expect(lineWords(podcast.lines[1]!, 3).every((w) => w.lit)).toBe(true)
  })
})

describe('PodcastPlayer', () => {
  it('links to the neighbouring episodes, also with the arrow keys', async () => {
    renderPlayer()
    expect(screen.getByRole('link', { name: 'Tập sau' })).toHaveAttribute(
      'href',
      '/lingo/podcasts/bye?exam=EN_BASIC',
    )
    expect(screen.queryByRole('link', { name: 'Tập trước' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Stories' })).toHaveAttribute(
      'href',
      '/lingo/podcasts?exam=EN_BASIC&series=Stories',
    )
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}')
    expect(push).toHaveBeenCalledExactlyOnceWith(
      '/lingo/podcasts/bye?exam=EN_BASIC',
    )
  })

  it('follows the audio and seeks to a clicked line', async () => {
    const { container } = renderPlayer()
    const audio = container.querySelector('audio')!
    audio.play = () => Promise.resolve()

    audio.currentTime = 4
    fireEvent.timeUpdate(audio)
    expect(screen.getByRole('button', { name: 'I am Anna.' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Goodbye.' }))
    expect(audio.currentTime).toBe(8)
    expect(screen.getByRole('button', { name: 'Goodbye.' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    expect(
      screen.getByRole('link', { name: 'learningenglish.voanews.com' }),
    ).toBeVisible()
  })

  it('hides and shows the transcript', async () => {
    renderPlayer()
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn lời' }))
    expect(screen.queryByText('Hello and welcome.')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Hiện lời' }))
    expect(screen.getByText('Hello and welcome.')).toBeVisible()
  })

  it('changes the playback speed', async () => {
    const { container } = renderPlayer()
    await userEvent.click(screen.getByRole('button', { name: '1.5×' }))
    expect(container.querySelector('audio')!.playbackRate).toBe(1.5)
  })
})
