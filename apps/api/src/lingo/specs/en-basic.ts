import type { ExamSpec, PartSpec } from './types'

const part = (
  code: string,
  name: string,
  nameVi: string,
  guide: string,
  extra: Partial<PartSpec> = {},
): PartSpec => ({
  code,
  name,
  nameVi,
  count: 10,
  miniCount: 5,
  types: ['SINGLE_CHOICE'],
  options: 3,
  questionsPerItem: [1, 1],
  media: ['text'],
  passage: false,
  transcript: false,
  spokenOptions: false,
  questionText: 'required',
  available: true,
  guide,
  ...extra,
})

/** Everyday English for beginners (CEFR A1–A2): lessons, practice and words, no tests or score. */
export const enBasic: ExamSpec = {
  code: 'EN_BASIC',
  name: 'Tiếng Anh cơ bản',
  kind: 'COURSE',
  language: 'en',
  available: true,
  sections: [
    {
      code: 'B',
      name: 'Basics',
      minutes: 15,
      score: {
        min: 0,
        max: 100,
        step: 1,
        table: [
          [0, 0],
          [1, 100],
        ],
      },
      parts: [
        part(
          'GRAMMAR',
          'Grammar',
          'Ngữ pháp',
          'One everyday sentence or two-line exchange with a blank written as "___", A1–A2 words only. Three options, exactly one correct.',
        ),
        part(
          'LISTENING',
          'Listening',
          'Nghe',
          'A short everyday conversation or message, 2–6 lines of A1–A2 English (`transcript`), then 1–3 printed questions about what was said.',
          { questionsPerItem: [1, 3], media: ['audio'], transcript: true },
        ),
        part(
          'READING',
          'Reading',
          'Đọc',
          'A short everyday text (message, notice, email, story, 40–120 words) in A1–A2 English, then 2–3 questions.',
          { questionsPerItem: [2, 3], passage: true },
        ),
      ],
    },
  ],
  skillTags: {
    'a1.be': 'Động từ to be',
    'a1.nouns': 'Danh từ, a / an / the',
    'a1.possession': 'Sở hữu, have got',
    'a1.present-simple': 'Hiện tại đơn',
    'a1.questions': 'Câu hỏi',
    'a1.there-is': 'There is / are, giới từ nơi chốn',
    'a1.can': 'Can, câu mệnh lệnh',
    'a1.present-continuous': 'Hiện tại tiếp diễn',
    'a2.past-simple': 'Quá khứ đơn',
    'a2.quantity': 'Some, any, much, many',
    'a2.comparison': 'So sánh',
    'a2.future': 'Going to, will',
    'a2.modals': 'Should, must, have to',
    'a2.present-perfect': 'Hiện tại hoàn thành',
    'a2.verb-patterns': 'To V, V-ing',
    'a2.linking': 'Nối câu, if',
    'comprehension.listening': 'Nghe hiểu',
    'comprehension.reading': 'Đọc hiểu',
  },
  difficulties: { EASY: 'Dễ (A1)', MEDIUM: 'Vừa (A2)', HARD: 'Khó (A2+)' },
}
