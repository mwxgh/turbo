import { LessonsAdmin } from '@/app/(app)/lingo/[exam]/teach/_components/lessons-admin'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'

export const dynamic = 'force-dynamic'

export default async function TeachLessonsPage({
  params,
}: PageProps<'/lingo/[exam]/teach/lessons'>) {
  const { exam } = await params
  return (
    <>
      <TeachHeader
        title="Bài học"
        description="Soạn giáo trình theo module: nội dung Markdown, điểm cần nhớ và phần luyện. Học viên chỉ thấy bài đã xuất bản."
      />
      <LessonsAdmin exam={exam} />
    </>
  )
}
