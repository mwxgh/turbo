import { randomUUID } from 'node:crypto'

import {
  BadRequestException,
  Inject,
  Injectable,
  type OnModuleDestroy,
} from '@nestjs/common'

import { DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

import { formatBytes } from '@repo/utils'

import type { CreateUploadDto } from './dto/create-upload.dto'
import type { PresignedUploadDto } from './dto/presigned-upload.dto'
import { type StorageConfig, s3Client } from './storage'

export const STORAGE_CONFIG = Symbol('STORAGE_CONFIG')

/** Everything uploaded through the API lives under this prefix. */
export const UPLOAD_PREFIX = 'uploads/'
/** Profile photos: `avatars/<userId>/<uuid>/<name>`, written by their owner (auth `me/avatar`). */
export const AVATAR_PREFIX = 'avatars/'
const PRESIGN_SECONDS = 5 * 60
/** Read URLs outlive a long test (2 h of TOEIC + margin). */
const READ_URL_SECONDS = 3 * 60 * 60

/** Keep names readable in the key but safe in URLs: "CV (final).pdf" → "CV-final-.pdf". */
const safeName = (name: string) =>
  name.replace(/[^\w.-]+/g, '-').slice(-120) || 'file'

/**
 * Browser → S3 uploads with presigned POST: the API only signs, the file never
 * passes through it. Size and Content-Type are part of the signed policy.
 */
/** Images users and Teach may upload; never HTML or SVG, which run scripts when opened. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

@Injectable()
export class FilesService implements OnModuleDestroy {
  private readonly client
  /** Signs with the public endpoint: the URL is used by the browser. */
  private readonly signer

  constructor(@Inject(STORAGE_CONFIG) private readonly config: StorageConfig) {
    this.client = s3Client(config)
    this.signer = s3Client(config, config.publicEndpoint)
  }

  /**
   * `prefix` (default `uploads/<yyyy>/<mm>/`), `maxBytes` (default the storage limit) and
   * `contentTypes` (default any) narrow what a caller may upload.
   */
  async createUpload(
    { fileName, contentType, size }: CreateUploadDto,
    options: {
      prefix?: string
      maxBytes?: number
      contentTypes?: readonly string[]
    } = {},
  ): Promise<PresignedUploadDto> {
    const { config, signer } = this
    const maxBytes = options.maxBytes ?? config.maxUploadBytes
    if (size > maxBytes)
      throw new BadRequestException(
        `File is larger than ${formatBytes(maxBytes)}`,
      )
    if (options.contentTypes && !options.contentTypes.includes(contentType))
      throw new BadRequestException(
        `File type must be one of ${options.contentTypes.join(', ')}`,
      )

    const month = new Date().toISOString().slice(0, 7).replace('-', '/')
    const prefix = options.prefix ?? `${UPLOAD_PREFIX}${month}/`
    const key = `${prefix}${randomUUID()}/${safeName(fileName)}`
    const { url, fields } = await createPresignedPost(signer, {
      Bucket: config.bucket,
      Key: key,
      Conditions: [
        ['content-length-range', 1, maxBytes],
        ['eq', '$Content-Type', contentType],
      ],
      Fields: { 'Content-Type': contentType },
      Expires: PRESIGN_SECONDS,
    })
    return { url, fields, key }
  }

  /** Temporary browser URL to read an uploaded object (images of learning content). */
  readUrl(key: string): Promise<string> {
    const { config, signer } = this
    return getSignedUrl(
      signer,
      new GetObjectCommand({ Bucket: config.bucket, Key: key }),
      { expiresIn: READ_URL_SECONDS },
    )
  }

  /** Only keys this API handed out (uploads and avatars): never arbitrary objects. */
  async remove(key: string): Promise<void> {
    const { config, client } = this
    if (
      ![UPLOAD_PREFIX, AVATAR_PREFIX].some((p) => key.startsWith(p)) ||
      key.split('/').includes('..')
    )
      throw new BadRequestException('Not an uploaded file')
    await client.send(
      new DeleteObjectCommand({ Bucket: config.bucket, Key: key }),
    )
  }

  onModuleDestroy() {
    this.client.destroy()
    this.signer.destroy()
  }
}
