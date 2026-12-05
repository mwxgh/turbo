import { PartialType } from '@nestjs/swagger'

import { BooleanField, StringField } from '@repo/nest-common'

export class CreatePlannerNoteDto {
  @StringField({ maxLength: 200, optional: true, example: 'Ý tưởng tuần sau' })
  title?: string

  @StringField({ maxLength: 10000, optional: true })
  body?: string

  @StringField({
    maxLength: 32,
    optional: true,
    nullable: true,
    example: 'Ý tưởng',
  })
  tag?: string | null

  @BooleanField({ optional: true })
  pinned?: boolean
}

export class UpdatePlannerNoteDto extends PartialType(CreatePlannerNoteDto) {}
