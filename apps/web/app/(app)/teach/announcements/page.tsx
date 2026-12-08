import { permanentRedirect } from 'next/navigation'

/** Old address of announcements: they moved to the admin area (ADR 0041). */
export default function TeachAnnouncementsPage() {
  permanentRedirect('/admin/notifications')
}
