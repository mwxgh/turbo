import { StringField } from '@repo/nest-common'

export class SetAvatarDto {
  /** Key from `POST /auth/me/avatar/uploads`, after the browser uploaded the photo */
  @StringField({ maxLength: 512, example: 'avatars/<userId>/<uuid>/me.png' })
  key: string
}
