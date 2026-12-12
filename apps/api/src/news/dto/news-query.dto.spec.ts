import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { describe, expect, it } from 'vitest'

import { DEFAULT_NEWS_TAGS, MAX_NEWS_TAGS } from '@repo/utils'

import { NewsQueryDto } from './news-query.dto'
import { NewsTopicsDto } from './news-topics.dto'
import { VnExpressQueryDto } from './vnexpress-query.dto'

const errorsOf = <T extends object>(dto: new () => T, body: object) =>
  validate(plainToInstance(dto, body))

describe('news DTOs', () => {
  it('takes a DEV.to tag, or none', async () => {
    for (const tag of DEFAULT_NEWS_TAGS)
      expect(await errorsOf(NewsQueryDto, { tag })).toEqual([])
    expect(await errorsOf(NewsQueryDto, {})).toEqual([])
    expect(await errorsOf(NewsQueryDto, { tag: 'Not a tag!' })).toHaveLength(1)
  })

  it('takes up to the max unique topics', async () => {
    expect(await errorsOf(NewsTopicsDto, { tags: ['ai', 'rust'] })).toEqual([])
    expect(await errorsOf(NewsTopicsDto, { tags: [] })).toEqual([])
    expect(await errorsOf(NewsTopicsDto, { tags: ['ai', 'ai'] })).toHaveLength(
      1,
    )
    const many = Array.from({ length: MAX_NEWS_TAGS + 1 }, (_, i) => `t${i}`)
    expect(await errorsOf(NewsTopicsDto, { tags: many })).toHaveLength(1)
  })

  it('takes a VnExpress feed, defaulting to the latest news', async () => {
    expect(await errorsOf(VnExpressQueryDto, { category: 'the-thao' })).toEqual(
      [],
    )
    expect(
      await errorsOf(VnExpressQueryDto, { category: 'startup' }),
    ).toHaveLength(1)
    expect(plainToInstance(VnExpressQueryDto, {}).category).toBe('tin-moi-nhat')
  })
})
