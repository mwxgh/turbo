---
title: Thông báo và ủng hộ (Buy me a coffee)
status: draft
applies-to: api, socket, web, db
---

# Thông báo và ủng hộ

## 1. Thông báo

Chuông ở thanh trên của mọi trang đã đăng nhập: số chưa đọc, 20 thông báo mới nhất, "Đánh dấu đã đọc". Thông báo mới tới ngay (socket) kèm một toast; bấm vào thì mở trang của nó và tính là đã đọc. Kiến trúc: ADR 0038.

| Loại (`NotificationKind`) | Khi nào                                                                               | Gửi cho                  | Mở trang                                               |
| ------------------------- | ------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------ |
| `PLANNER_REMINDER`        | 07:30 giờ Việt Nam: tổng hợp việc hôm nay của mọi app ("Hôm nay: 3 việc · 32 thẻ")    | Người còn việc chưa xong | `/planner`                                             |
| `PLANNER_REMINDER`        | 19:00: những việc hôm nay còn dở ("Còn dở hôm nay: 32 thẻ")                           | Người còn việc chưa xong | trang của việc đó (một việc) hoặc `/planner`           |
| `STUDY_REMINDER`          | Không còn gửi: gộp vào `PLANNER_REMINDER` (ADR 0039); giữ trong enum cho thông báo cũ | –                        | –                                                      |
| `JOB_DONE` / `JOB_FAILED` | Một lần AI sinh câu / sinh đề ở khu ra đề Lingo xong hoặc lỗi                         | Admin đã bấm chạy        | `/lingo/<exam>/teach/items` hoặc `/lingo/<exam>/teach` |
| `CONTENT_PUBLISHED`       | Đề Lingo được xuất bản (ở `/lingo/<exam>/teach/tests` hoặc `content:import`)          | Mọi người dùng           | `/lingo/tests/<id>`                                    |
| `CONTENT_PUBLISHED`       | Bài học Lingo được lưu ở trạng thái xuất bản                                          | Mọi người dùng           | `/lingo/lessons/<slug>`                                |
| `CONTENT_PUBLISHED`       | Chủ đề (track) Studio được xuất bản (trang quản lý hoặc `content:import`)             | Mọi người dùng           | `/studio/tracks/<slug>`                                |
| `ANNOUNCEMENT`            | Admin gửi ở `/admin/notifications` (tiêu đề, nội dung, trang mở tuỳ chọn)             | Mọi người dùng           | Trang admin chọn                                       |

- Việc hôm nay của Lingo, Studio và Planner lấy từ `AgendaSource` của từng app ([planner.md](planner.md) mục 7, ADR 0039). App mới không thêm cron nhắc riêng. Cron chạy trong app `worker` (ADR 0040).
- Mỗi nhắc nhở / nội dung chỉ gửi **một lần** cho mỗi người (`dedupeKey`: `reminder:morning:<ngày>`, `reminder:evening:<ngày>`, `published:lingo-test:<id>`…). Gỡ rồi xuất bản lại không gửi lại.
- `content:import` lưu thông báo vào DB nhưng không đẩy realtime (script không có socket): người dùng thấy khi tải trang.
- API: `GET /notifications` (danh sách, `ListQueryDto`), `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all`, `POST /notifications/announcements` (chỉ admin).
- Chưa làm: push trình duyệt / mobile khi không mở app, tuỳ chọn tắt từng loại, app mobile.

## 2. Ủng hộ (Buy me a coffee)

Thẻ "Buy me a coffee" ở trang chủ (`/`), dưới các ứng dụng: nút "Support" mở hộp thoại có khung ủng hộ của **Ko-fi** (`https://ko-fi.com/novamei`, iframe; tiền về PayPal của chủ app; bước trả tiền có thể mở cửa sổ PayPal), kèm link "Open on Ko-fi" (tab mới) khi khung không tải được. Link đặt ở `SUPPORT_URL` (`apps/web/lib/support.ts`); chỉ nhận `https://ko-fi.com/<tên>`, để trống thì thẻ không hiện. Không dùng script / nút nổi của Ko-fi; app không giữ khoá thanh toán và không ghi lại người ủng hộ (ADR 0038).
