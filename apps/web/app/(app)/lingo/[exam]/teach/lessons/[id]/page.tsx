import { EditLesson } from '@/app/(app)/lingo/[exam]/teach/lessons/[id]/edit-lesson'

export const dynamic = 'force-dynamic'

export default async function EditLessonPage({
  params,
}: PageProps<'/lingo/[exam]/teach/lessons/[id]'>) {
  const { exam, id } = await params
  return <EditLesson exam={exam} id={id} />
}
