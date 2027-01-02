import { StringField } from '@repo/nest-common'

export class PodcastListQueryDto {
  @StringField({ maxLength: 80, optional: true, example: 'As It Is' })
  series?: string
}
