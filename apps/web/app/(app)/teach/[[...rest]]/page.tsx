import { permanentRedirect } from 'next/navigation'

import { DEFAULT_EXAM, teachHref } from '@/lib/lingo'

/**
 * Old teacher site: it moved into each course (`/lingo/<exam>/teach`, ADR 0048). Links kept in
 * notifications and bookmarks land on the same page of the default course.
 */
export default async function OldTeachPage({
  params,
}: PageProps<'/teach/[[...rest]]'>) {
  const { rest = [] } = await params
  if (rest[0] === 'announcements') permanentRedirect('/admin/notifications')
  permanentRedirect(
    teachHref(DEFAULT_EXAM, rest.length ? `/${rest.join('/')}` : ''),
  )
}
