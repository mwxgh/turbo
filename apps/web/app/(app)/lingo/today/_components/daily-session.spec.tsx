import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { type DailyPlan, dailyQueryOptions } from '@/lib/queries/lingo'
import { createTestQueryClient, renderWithQuery } from '@/lib/test-utils'

import { DailySession } from './daily-session'
import { clozeOf, sameTerm } from './word-step'

const actions = vi.hoisted(() => ({
  reviewCard: vi.fn(),
  markCardKnown: vi.fn(),
  finishDailyStep: vi.fn(),
  startDailyPractice: vi.fn(),
  saveAnswer: vi.fn(),
  submitAttempt: vi.fn(),
  sendDailyWriting: vi.fn(),
}))
vi.mock('@/lib/lingo-actions', () => actions)

const card = (term: string, meaningVi: string, isNew: boolean) => ({
  id: term,
  deckId: 'd1',
  term,
  meaningVi,
  isNew,
  state: 0,
  pos: null,
  reading: null,
  example: `The ${term} is here.`,
  exampleVi: null,
  topic: null,
  extensions: null,
  audioKey: null,
  createdAt: '2026-12-30T00:00:00Z',
})

const plan: DailyPlan = {
  steps: [
    { id: 'WORDS', done: false },
    { id: 'INPUT', done: false },
    { id: 'WRITE', done: false },
  ],
  cards: [card('nurse', 'y tá', false), card('key', 'chìa khoá', true)],
  input: 'READING',
  fix: null,
  writing: {
    words: [
      {
        id: 'w1',
        term: 'nurse',
        meaningVi: 'y tá',
        example: 'She is a nurse.',
      },
    ],
    text: null,
    feedback: null,
  },
}

function renderSession(done: string[] = []) {
  const queryClient = createTestQueryClient()
  queryClient.setQueryData(dailyQueryOptions('EN_BASIC').queryKey, {
    ...plan,
    steps: plan.steps.map((s) => ({ ...s, done: done.includes(s.id) })),
  })
  vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue()
  return renderWithQuery(<DailySession exam="EN_BASIC" />, queryClient)
}

describe('DailySession', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    for (const action of Object.values(actions))
      action.mockResolvedValue({ data: null })
  })

  it('asks for the word: right is Good, wrong is Again and comes back; new words are shown first', async () => {
    const user = userEvent.setup()
    renderSession()
    const type = (text: string) =>
      user.type(screen.getByLabelText('Từ tiếng Anh'), `${text}{Enter}`)

    expect(screen.getByText('The ____ is here.')).toBeVisible()
    await type('nurs')
    expect(await screen.findByText(/Chưa đúng/)).toBeVisible()
    expect(actions.reviewCard).toHaveBeenLastCalledWith('nurse', 1)
    await user.keyboard('{Enter}')

    // The new word: shown, then typed after the one that was wrong
    expect(screen.getByText('key')).toBeVisible()
    await user.click(screen.getByRole('button', { name: /lát nữa gõ lại/ }))
    await type(' Nurse ')
    expect(await screen.findByText('Đúng rồi')).toBeVisible()
    expect(actions.reviewCard).toHaveBeenLastCalledWith('nurse', 3)
    await user.keyboard('{Enter}')
    await type('key')
    await screen.findByText('Đúng rồi')
    await user.click(screen.getByRole('button', { name: 'Tiếp' }))

    await user.click(screen.getByRole('button', { name: /phần tiếp theo/ }))
    expect(actions.finishDailyStep).toHaveBeenCalledWith('EN_BASIC', 'WORDS')
  })

  it('answers the questions on the page and explains them', async () => {
    const user = userEvent.setup()
    const question = {
      id: 'q1',
      itemId: 'i1',
      passage: 'Lan is a nurse.',
      transcript: null,
      audioUrl: null,
      text: 'What is her job?',
      options: ['Nurse', 'Teacher'],
    }
    const attempt = {
      id: 'a1',
      total: 1,
      submittedAt: null,
      questions: [question],
    }
    actions.startDailyPractice.mockResolvedValue({ data: attempt })
    actions.saveAnswer.mockResolvedValueOnce({ errors: ['offline'] })
    actions.submitAttempt.mockResolvedValue({
      data: {
        ...attempt,
        submittedAt: '2026-12-30T03:00:00Z',
        correct: 0,
        questions: [
          { ...question, correct: false, answer: 0, explanationVi: 'Vì y tá.' },
        ],
      },
    })
    renderSession(['WORDS'])
    await user.click(screen.getByRole('button', { name: 'Bắt đầu' }))
    const check = await screen.findByRole('button', { name: 'Kiểm tra' })
    expect(check).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'Teacher' }))
    // An answer that was not saved is not graded
    await user.click(check)
    await waitFor(() => expect(check).toBeEnabled())
    expect(actions.submitAttempt).not.toHaveBeenCalled()

    await user.click(check)
    expect(await screen.findByText('Vì y tá.')).toBeVisible()
    expect(actions.saveAnswer).toHaveBeenLastCalledWith('a1', 'q1', {
      choice: 1,
    })
    expect(screen.getByText('Đúng 0/1 câu')).toBeVisible()
  })

  it('shows the correction, or examples when there is none', async () => {
    const user = userEvent.setup()
    actions.sendDailyWriting.mockResolvedValueOnce({
      data: {
        feedback: { corrected: 'I am a nurse.', notes: ['Thiếu "am".'] },
      },
    })
    const first = renderSession(['WORDS', 'INPUT'])
    await user.type(screen.getByLabelText('Câu của bạn'), 'I nurse.')
    await user.click(screen.getByRole('button', { name: 'Gửi bài' }))
    expect(await screen.findByText('I am a nurse.')).toBeVisible()
    expect(screen.getByText('Thiếu "am".')).toBeVisible()
    first.unmount()

    actions.sendDailyWriting.mockResolvedValueOnce({ data: { feedback: null } })
    renderSession(['WORDS', 'INPUT'])
    await user.type(screen.getByLabelText('Câu của bạn'), 'I nurse.')
    await user.click(screen.getByRole('button', { name: 'Gửi bài' }))
    expect(await screen.findByText('She is a nurse.')).toBeVisible()
  })

  it('ends when every step is done', () => {
    renderSession(['WORDS', 'INPUT', 'WRITE'])
    expect(
      screen.getByRole('heading', { name: 'Xong buổi học hôm nay' }),
    ).toBeVisible()
  })
})

describe('word helpers', () => {
  it('compares words without case, spacing and apostrophe style', () => {
    expect(sameTerm('  Get  UP ', 'get up')).toBe(true)
    expect(sameTerm('o’clock', "o'clock")).toBe(true)
    expect(sameTerm('', 'key')).toBe(false)
  })

  it('blanks the word, its -s form too, and nothing inside another word', () => {
    expect(clozeOf('She cooks well.', 'cook')).toBe('She ____ well.')
    expect(clozeOf('He lent me a pen.', 'lend')).toBeNull()
    expect(clozeOf('A monkey.', 'key')).toBeNull()
  })
})
