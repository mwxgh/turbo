import { StringField } from '@repo/nest-common'
import { MAX_NEWS_TAGS, NEWS_TAG_PATTERN } from '@repo/utils'

export class NewsTopicsDto {
  /** DEV.to tags in tab order; empty = back to the defaults */
  @StringField({
    pattern: NEWS_TAG_PATTERN,
    each: true,
    maxItems: MAX_NEWS_TAGS,
    uniqueItems: true,
  })
  tags!: string[]
}
