import type { PresignedUpload } from '@repo/types'
import type { UploadFn } from '@repo/ui/components/file-upload'
import { uploadFile } from '@repo/utils'

import { apiFetch } from './api'

/**
 * Upload to S3 through a presigned POST from the API (`path` signs it): the file goes straight
 * from the browser to storage (progress included); resolves with its key.
 */
const uploadVia =
  (path: string): UploadFn<{ key: string }> =>
  async (file, { onProgress, signal }) => {
    const { url, fields, key } = await apiFetch<PresignedUpload>(path, {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        size: file.size,
      }),
      signal,
    })
    await uploadFile(url, file, { fields, onProgress, signal })
    return { key }
  }

/** Teach content media (admins). */
export const uploadToStorage = uploadVia('/files/uploads')

/** The signed-in user's profile photo (JPEG, PNG or WebP, up to 2 MB). */
export const uploadAvatar = uploadVia('/auth/me/avatar/uploads')

export const deleteFromStorage = (key: string) =>
  apiFetch<void>(`/files?key=${encodeURIComponent(key)}`, { method: 'DELETE' })
