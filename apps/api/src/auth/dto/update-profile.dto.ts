import { PickType } from '@nestjs/swagger'

import { StringField } from '@repo/nest-common'

import { RegisterDto } from './register.dto'

/** PATCH /auth/me: only the fields sent change. Username keeps the sign-up rules; it cannot be removed. */
export class UpdateProfileDto extends PickType(RegisterDto, ['username']) {
  /** `''` removes the name (the username or email is shown instead) */
  @StringField({
    optional: true,
    maxLength: 100,
    allowEmpty: true,
    emptyToUndefined: false,
    example: 'Jane Doe',
  })
  name?: string
}
