import { EnumField, StringField } from '@repo/nest-common'

/** Steps of the daily session, in the order they are taken */
export const DailyStep = {
  WORDS: 'WORDS',
  INPUT: 'INPUT',
  WRITE: 'WRITE',
  FIX: 'FIX',
} as const
export type DailyStep = (typeof DailyStep)[keyof typeof DailyStep]

/** The steps answered as questions */
export const DailyPractice = { INPUT: 'INPUT', FIX: 'FIX' } as const
export type DailyPractice = (typeof DailyPractice)[keyof typeof DailyPractice]

export class DailyStepDto {
  @EnumField(DailyStep)
  step: DailyStep
}

export class DailyPracticeDto {
  @EnumField(DailyPractice)
  step: DailyPractice
}

export class DailyWritingDto {
  @StringField({
    minLength: 1,
    maxLength: 500,
    example: 'I live with my parents.',
  })
  text: string
}
