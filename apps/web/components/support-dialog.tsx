'use client'

import { ExternalLink } from 'pulsoicon-react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@repo/ui/components/dialog'

import { supportEmbedUrl } from '@/lib/support'

/**
 * "Buy me a coffee" (account menu): Ko-fi's donation panel in a dialog (payment may still open
 * a PayPal window), with the Ko-fi page as a fallback.
 */
export function SupportDialog({
  url,
  open,
  onOpenChange,
}: {
  url: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Buy me a coffee</DialogTitle>
          <DialogDescription>
            Pick an amount below; Ko-fi handles the payment (PayPal or card).
          </DialogDescription>
        </DialogHeader>
        <iframe
          src={supportEmbedUrl(url)}
          title="Ko-fi donation panel"
          // Ko-fi's script, forms and the PayPal window; nothing reaches this page
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
          allow="payment"
          className="h-[min(680px,70dvh)] w-full rounded-lg border bg-white"
        />
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 self-end text-sm
            text-muted-foreground hover:text-foreground"
        >
          Open on Ko-fi
          <ExternalLink aria-hidden="true" className="size-3.5" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </DialogContent>
    </Dialog>
  )
}
