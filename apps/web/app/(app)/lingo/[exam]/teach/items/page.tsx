import { ReviewQueuePanel } from '@/app/(app)/lingo/[exam]/teach/_components/content-panels'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'

export const dynamic = 'force-dynamic'

export default async function TeachItemsPage({
  params,
}: PageProps<'/lingo/[exam]/teach/items'>) {
  const { exam } = await params
  return (
    <>
      <TeachHeader
        title="Ngân hàng câu hỏi"
        description="Đọc từng câu, tải ảnh Part 1, rồi duyệt hoặc loại. Học viên chỉ thấy câu đã xuất bản."
      />
      <ReviewQueuePanel exam={exam} />
    </>
  )
}
