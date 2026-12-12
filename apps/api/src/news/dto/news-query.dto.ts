import { StringField } from '@repo/nest-common'
import { NEWS_TAG_PATTERN } from '@repo/utils'

export class NewsQueryDto {
  /** One of the user's topics; none = all topics */
  @StringField({ pattern: NEWS_TAG_PATTERN, optional: true })
  tag?: string
}
