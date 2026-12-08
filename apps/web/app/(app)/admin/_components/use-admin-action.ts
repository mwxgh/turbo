'use client'

import { useCallback } from 'react'

import { useQueryClient } from '@tanstack/react-query'

import { type ActionState, withToast } from '@/lib/action-toast'
import { adminKeys } from '@/lib/queries/admin'

/** Runs an admin write with a toast, then refreshes every admin query. */
export function useAdminAction() {
  const queryClient = useQueryClient()
  return useCallback(
    async (
      action: Promise<ActionState>,
      messages: { success: string; error: string },
    ) => {
      const res = await withToast(action, messages)
      if (!res.errors)
        await queryClient.invalidateQueries({ queryKey: adminKeys.all })
      return res
    },
    [queryClient],
  )
}
