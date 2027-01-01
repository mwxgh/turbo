import { GenerateTestPanel } from '@/app/(app)/lingo/[exam]/teach/_components/ai-panels'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'
import {
  AssembleTestPanel,
  TestsListPanel,
} from '@/app/(app)/lingo/[exam]/teach/_components/tests-panel'

export const dynamic = 'force-dynamic'

export default async function TeachTestsPage({
  params,
}: PageProps<'/lingo/[exam]/teach/tests'>) {
  const { exam } = await params
  return (
    <>
      <TeachHeader
        title="Bộ đề"
        description="Ghép đề từ câu đã duyệt hoặc để AI sinh trọn bộ, rồi xem lại và xuất bản cho học viên"
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <AssembleTestPanel exam={exam} />
        <GenerateTestPanel exam={exam} />
      </div>
      <TestsListPanel />
    </>
  )
}
