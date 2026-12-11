import type { Me } from '@repo/types'
import { cn } from '@repo/ui/lib/utils'

import { displayName } from '@/components/user-menu'

/** Two letters for the avatar: initials of the name, else the start of the handle. */
const initials = (name: string) => {
  const words = name.trim().split(/\s+/)
  return (
    words.length > 1 ? `${words[0]![0]}${words.at(-1)![0]}` : name.slice(0, 2)
  ).toUpperCase()
}

/** The profile photo, or the initials of the name on a tile. Decorative: the name is shown beside it. */
export function UserAvatar({
  user,
  className,
}: {
  user: Me
  className?: string
}) {
  const box = cn(
    `flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg
    bg-muted text-xs font-medium`,
    className,
  )
  return user.avatarUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL: next/image would cache it past expiry
    <img src={user.avatarUrl} alt="" className={cn(box, 'object-cover')} />
  ) : (
    <span aria-hidden="true" className={box}>
      {initials(displayName(user))}
    </span>
  )
}
