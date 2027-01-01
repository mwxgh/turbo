import {
  ImportCardsPanel,
  ImportItemsPanel,
} from '@/app/(app)/lingo/[exam]/teach/_components/content-panels'
import { TeachHeader } from '@/app/(app)/lingo/[exam]/teach/_components/teach-header'

export const dynamic = 'force-dynamic'

export default async function TeachImportPage({
  params,
}: PageProps<'/lingo/[exam]/teach/import'>) {
  const { exam } = await params
  return (
    <>
      <TeachHeader
        title="Nhập dữ liệu"
        description="Nhập câu hỏi từ JSON, từ vựng từ CSV"
      />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <ImportItemsPanel exam={exam} />
        <ImportCardsPanel exam={exam} />
      </div>
    </>
  )
}
