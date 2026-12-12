import { EnumField } from '@repo/nest-common'
import {
  DEFAULT_VNEXPRESS_CATEGORY,
  VNEXPRESS_CATEGORIES,
  type VnExpressCategory,
} from '@repo/utils'

export class VnExpressQueryDto {
  /** A feed slug; EnumField takes an enum-like object (slug → slug), not an array */
  @EnumField(
    Object.fromEntries(Object.keys(VNEXPRESS_CATEGORIES).map((c) => [c, c])),
    { optional: true, enumName: 'VnExpressCategory' },
  )
  category: VnExpressCategory = DEFAULT_VNEXPRESS_CATEGORY
}
