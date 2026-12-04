import { TeachHeader } from '@/app/(app)/teach/_components/teach-header'

import { AnnouncementForm } from './_components/announcement-form'

export default function TeachAnnouncementsPage() {
  return (
    <>
      <TeachHeader
        title="Thông báo"
        description="Gửi một thông báo tới mọi người dùng: bảo trì, tính năng mới, lời nhắn cho học viên."
      />
      <div className="max-w-2xl">
        <AnnouncementForm />
      </div>
    </>
  )
}
