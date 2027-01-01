import { permanentRedirect } from 'next/navigation'

/** Old address of the content tools: they live in each course's menu now (ADR 0048). */
export default function LingoAdminPage() {
  permanentRedirect('/lingo')
}
