import { PartialType } from '@nestjs/swagger'

import { DateStringField, StringField, UuidField } from '@repo/nest-common'

export class CreatePlannerHabitDto {
  @StringField({ minLength: 2, maxLength: 80, example: 'Đọc sách 20 phút' })
  name: string

  @StringField({ maxLength: 300, optional: true, nullable: true })
  why?: string | null

  @StringField({ maxLength: 16, optional: true, example: 'emerald' })
  color?: string
}

export class UpdatePlannerHabitDto extends PartialType(CreatePlannerHabitDto) {}

/** `/planner/habits/:id/checks/:date` */
export class PlannerHabitCheckParams {
  @UuidField()
  id: string

  /** `yyyy-MM-dd`, today or earlier */
  @DateStringField({ example: '2026-11-24' })
  date: string
}
