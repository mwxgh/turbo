import { Role } from '@repo/db'
import { EnumField } from '@repo/nest-common'

export class UpdateUserRoleDto {
  @EnumField(Role)
  role: Role
}
