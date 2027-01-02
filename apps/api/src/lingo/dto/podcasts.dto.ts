import { StringField } from '@repo/nest-common'

export class PodcastSearchQueryDto {
  /** Words said in the episode; "in quotes" for that exact phrase */
  @StringField({ minLength: 2, maxLength: 100, example: 'climate change' })
  q: string
}

export class PodcastListQueryDto {
  @StringField({ maxLength: 80, optional: true, example: 'As It Is' })
  series?: string
}
