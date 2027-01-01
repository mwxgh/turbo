import { LessonEditor } from '@/app/(app)/lingo/[exam]/teach/_components/lesson-editor'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'

export const dynamic = 'force-dynamic'

export default async function NewLessonPage({
  params,
  searchParams,
}: PageProps<'/lingo/[exam]/teach/lessons/new'>) {
  const [{ exam }, { module }] = await Promise.all([params, searchParams])
  return (
    <>
      <TeachHeader
        title="Bài mới"
        description="Bài mới ở trạng thái nháp cho tới khi bạn chọn xuất bản."
      />
      <LessonEditor
        exam={exam}
        moduleId={typeof module === 'string' ? module : undefined}
      />
    </>
  )
}
