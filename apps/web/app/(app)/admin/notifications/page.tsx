import { DashboardHeader } from '@/components/dashboard'

import { AnnouncementForm } from './_components/announcement-form'

export default function AdminNotificationsPage() {
  return (
    <>
      <DashboardHeader
        title="Thông báo"
        description="Gửi một thông báo tới chuông của mọi người dùng (bảo trì, tính năng mới); ai đang mở app thấy ngay. Worker gửi qua hàng đợi."
      />
      <div className="max-w-2xl">
        <AnnouncementForm />
      </div>
    </>
  )
}
