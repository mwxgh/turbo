import {
  GenerateCardsPanel,
  GenerateItemsPanel,
} from '@/app/(app)/lingo/[exam]/teach/_components/ai-panels'
import { BatchesPanel } from '@/app/(app)/lingo/[exam]/teach/_components/content-panels'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'

export const dynamic = 'force-dynamic'

export default async function TeachAiPage({
  params,
}: PageProps<'/lingo/[exam]/teach/ai'>) {
  const { exam } = await params
  return (
    <>
      <TeachHeader
        title="Sinh bằng AI"
        description="AI soạn câu theo Part hoặc điền thẻ từ vựng. Kết quả vào ngân hàng câu hỏi ở trạng thái nháp để bạn duyệt."
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <GenerateItemsPanel exam={exam} />
        <GenerateCardsPanel exam={exam} />
      </div>
      <BatchesPanel />
    </>
  )
}
