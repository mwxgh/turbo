import { PartialType } from '@nestjs/swagger'

import { PlannerMood } from '@repo/db'
import { DateStringField, EnumField, StringField } from '@repo/nest-common'

export class CreatePlannerJournalEntryDto {
  /** Day the entry is about, `yyyy-MM-dd`; omitted = today */
  @DateStringField({ optional: true, example: '2026-11-24' })
  date?: string

  @EnumField(PlannerMood, {
    optional: true,
    nullable: true,
    enumName: 'PlannerMood',
  })
  mood?: PlannerMood | null

  @StringField({ maxLength: 200, optional: true, nullable: true })
  title?: string | null

  @StringField({ maxLength: 5000, example: 'Xong bản nháp báo cáo.' })
  body: string

  /** The writing prompt the entry answers */
  @StringField({ maxLength: 200, optional: true, nullable: true })
  prompt?: string | null
}

export class UpdatePlannerJournalEntryDto extends PartialType(
  CreatePlannerJournalEntryDto,
) {}
