---
title: '0038: Thông báo lưu trong DB, đẩy realtime qua socket bằng Redis emitter; ủng hộ qua trang Ko-fi'
status: draft
decision: accepted
date: 2026-12-04
---

# 0038: Thông báo lưu trong DB, đẩy realtime qua socket bằng Redis emitter; ủng hộ qua trang Ko-fi

## Bối cảnh

Người dùng muốn có thông báo: nhắc học hằng ngày, kết quả việc chạy nền (AI ở Lingo Teach), nội dung mới, thông báo từ admin. Họ chọn chuông + realtime (không push trình duyệt / mobile). Họ cũng muốn một chỗ "Buy me a coffee" ở trang chủ. Ban đầu định dùng Stripe Payment Link, nhưng Stripe không mở tài khoản cho cá nhân ở Việt Nam [Unverified], nên chuyển sang Ko-fi (tiền về PayPal của chủ app).

Ràng buộc: realtime đã có ở app `socket` (Socket.IO, `RedisIoAdapter` qua Redis pub/sub, ADR về socket). Api không chạy server Socket.IO. Api chưa có lịch chạy định kỳ.

## Quyết định

- Mỗi thông báo là một dòng `Notification` **của một người dùng** (kể cả thông báo gửi mọi người: mỗi người một dòng, để có trạng thái đã đọc riêng). `dedupeKey` + unique `(userId, dedupeKey)` làm việc gửi lặp lại (cron chạy lại, nhiều instance api, xuất bản lại) không tạo dòng mới.
- Thông báo **PHẢI** tạo qua `NotificationsService` (`apps/api/src/notifications`): `notify`, `notifyAll`, `contentPublished`. Service lưu dòng rồi đẩy `notification:new` (`@repo/socket-events`) tới phòng `userRoom(id)` bằng `createSocketEmitter` (`@repo/infra/redis/socket-emitter`, gói `@socket.io/redis-emitter`; subpath riêng vì api không cài `@nestjs/platform-socket.io` mà `@repo/infra/redis/socket-io` cần) trên cùng kênh Redis của `RedisIoAdapter`. Đẩy lỗi thì chỉ ghi log: dòng đã lưu.
- App `socket` cho mỗi kết nối vào phòng của user (`NotificationsGateway`).
- Nhắc học: `@nestjs/schedule`, `@Cron('0 19 * * *', Asia/Ho_Chi_Minh)` trong `RemindersService`; khoá trùng bằng `dedupeKey` có ngày.
- Web: chuông `NotificationBell` trong thanh trên của `SectionNav` và `AppHeader`; kết nối socket dùng chung qua `acquireSocket()` (đếm người dùng, đóng khi không còn ai).
- Ủng hộ: chỉ một link trang Ko-fi công khai (`SUPPORT_URL` trong `apps/web/lib/support.ts`, chỉ nhận `https://ko-fi.com/<tên>`). Khung ủng hộ của Ko-fi mở trong hộp thoại của app (iframe có `sandbox`), không nhúng script / nút nổi của Ko-fi; **KHÔNG ĐƯỢC** đưa khoá thanh toán nào vào repo hay api cho tính năng này.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Thông báo còn khi offline, có đã đọc / chưa đọc; realtime không cần api giữ kết nối; nhiều instance api / socket vẫn đúng (Redis). Ủng hộ không cần backend, không có bí mật.                                                                                                                              |
| Đánh đổi | Gửi cho mọi người = N dòng (ổn ở quy mô hiện tại; nhiều người dùng thì cần bảng broadcast riêng). Cron chạy trong mọi instance api (dedupe chặn gửi trùng). Không biết ai đã ủng hộ.                                                                                                                       |
| Áp dụng  | `apps/api/src/notifications`, `apps/socket/src/notifications`, `packages/socket-events`, `packages/infra/src/redis/socket-emitter.ts`, `apps/web/components/notification-bell.tsx`, `apps/web/lib/support.ts`; e2e `apps/api/test/notifications.e2e-spec.ts`, `apps/socket/test/notifications.e2e-spec.ts` |

## Phương án đã cân nhắc

| Phương án                                     | Lý do không chọn                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Chỉ poll, không realtime                      | Người dùng chọn realtime.                                                                      |
| Push trình duyệt / Expo push                  | Người dùng không chọn lần này (cần VAPID, xin quyền).                                          |
| Api publish kênh Redis riêng, socket tự relay | Phải viết thêm subscriber; emitter chính thức của Socket.IO làm sẵn việc này.                  |
| Stripe Payment Link / Checkout, Airwallex     | Cần tài khoản (doanh nghiệp) ở nước Stripe / Airwallex hỗ trợ; Việt Nam không có [Unverified]. |
| Buy Me a Coffee                               | Phí nền tảng ~5%, rút tiền qua Stripe [Unverified]; Ko-fi 0% và rút qua PayPal.                |
| VietQR (ảnh QR chuyển khoản)                  | Để sau; lộ số tài khoản trên trang. Có thể thêm cạnh Ko-fi.                                    |

## Nguồn

Lựa chọn của người dùng ngày 2026-12-04. Yêu cầu: [docs/product/notifications.md](../product/notifications.md).
