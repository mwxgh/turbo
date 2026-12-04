'use client'

import { Coffee, ExternalLink } from 'pulsoicon-react'

import { Button } from '@repo/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@repo/ui/components/dialog'

import { supportEmbedUrl, supportUrl } from '@/lib/support'

/**
 * "Buy me a coffee": opens Ko-fi's donation panel in a dialog (payment may still open a PayPal
 * window), with the Ko-fi page as a fallback; nothing until a link is set.
 */
export function SupportCard({ url = supportUrl() }: { url?: string | null }) {
  if (!url) return null
  return (
    <section
      aria-labelledby="support-heading"
      className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5
        shadow-xs"
    >
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-lg
          bg-amber-500/10 text-amber-700 dark:bg-amber-400/15
          dark:text-amber-300"
      >
        <Coffee aria-hidden="true" className="size-5.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="support-heading" className="font-medium">
          Buy me a coffee
        </h2>
        <p className="text-sm text-pretty text-muted-foreground">
          Enjoying the apps? A coffee helps keep them growing.
        </p>
      </div>
      <Dialog>
        <DialogTrigger
          render={
            <Button className="bg-amber-500 text-white hover:bg-amber-600" />
          }
        >
          <Coffee aria-hidden="true" />
          Support
        </DialogTrigger>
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
    </section>
  )
}
