---
title: '0041: Khu /admin trong web; dịch vụ báo heartbeat, worker công bố lịch chạy qua Redis'
status: draft
decision: accepted
date: 2026-12-08
---

# 0041: Khu /admin trong web; dịch vụ báo heartbeat, worker công bố lịch chạy qua Redis

## Bối cảnh

- Sau ADR 0040 có hàng đợi BullMQ và cron trong `apps/worker`. Người dùng không muốn Bull Board; muốn một khu admin để quản lý chung các app: người dùng, hàng đợi, lịch chạy, hệ thống, thông báo.
- Người dùng chọn: khu `/admin` trong `apps/web` (không thêm app web riêng); phase 1 có Người dùng, Hàng đợi, Lịch chạy + Hệ thống, Thông báo; khoá tài khoản làm luôn.
- `User.disabledAt` đã có và đã được kiểm ở login / refresh / me / OAuth. `RevokedSessions` (Redis) đã thu hồi được access token ngay.
- api không đọc được `SchedulerRegistry` của worker (process khác) và không biết process nào đang chạy.

## Quyết định

- Khu quản trị là **`/admin`** trong `apps/web` (`app/(app)/admin/`), theo ADR 0036 (`SectionNav`, `AdminNav`) và ADR 0037 (trang tổng quan từ `@/components/dashboard`, một endpoint `GET /api/admin/dashboard`). Layout trả `notFound()` cho người không phải admin; api **PHẢI** có `@Roles('ADMIN')` + `@UseGuards(ThrottlerGuard)` trên mọi controller `admin/*`.
- Khu admin riêng của một app (Lingo Teach `/teach`) giữ nguyên chỗ, chỉ được liên kết từ nhóm "Quản trị từng app" của `AdminNav`. Việc chung của nền tảng (thông báo cho mọi người) chuyển về `/admin/notifications`.
- api module `apps/api/src/admin/`:
  - `admin/users`: danh sách (`defineListSpecFor<User>`, `omit: { passwordHash: true }`, số phiên còn hiệu lực), đổi quyền, khoá (`disabledAt` + thu hồi mọi phiên, gồm access token qua `RevokedSessions`), mở khoá, đăng xuất mọi nơi. Admin **KHÔNG ĐƯỢC** đổi quyền hay khoá chính mình (400).
  - `admin/queues`: số job theo trạng thái của mọi queue trong `QUEUES`, 50 job mới nhất của một trạng thái, thử lại (chỉ job lỗi), xoá.
  - `admin/system`: dịch vụ đang chạy, lịch chạy, kết nối Postgres / Redis của api.
- **Heartbeat**: mọi app Nest (`api`, `socket`, `worker`) **PHẢI** có `HeartbeatModule.forRoot({ service })` (`@repo/infra/redis`): mỗi 10 s ghi `heartbeat:<service>:<host>:<pid>` (hết hạn sau 30 s), xoá khi tắt. Không có key = dịch vụ không chạy.
- **Lịch chạy**: cron trong worker **PHẢI** khai bằng `@ScheduledJob('<app>.<việc>', biểu thức)` (thay cho `@Cron(…, VIETNAM_TIME)` + `JobRunner.run` viết tay của ADR 0040; giờ mặc định `Asia/Ho_Chi_Minh`). Decorator đăng ký `@Cron` có tên và chạy method qua `JobRunner`. `JobRunner` ghi kết quả mỗi lần chạy vào hash `schedule:last-runs`; `ScheduleReporter` mỗi 30 s ghi danh sách job (tên, biểu thức, múi giờ, lần chạy tới) vào `schedule:jobs` (hết hạn 90 s). Key nằm trong `SCHEDULE_KEYS` của `@repo/agenda/jobs`; api chỉ đọc.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Một chỗ cho admin xem và xử lý: tài khoản, job lỗi, cron có chạy không, dịch vụ nào chết. Không thêm app, image hay thư viện UI (Bull Board). Khoá tài khoản có hiệu lực ngay.                                                                                                                                                                                                                |
| Đánh đổi | Thêm vài lệnh Redis định kỳ mỗi process. Trạng thái dịch vụ trễ tới 30 s. Bỏ quyền admin chỉ có hiệu lực khi access token hết hạn / được làm mới. Màn hình hàng đợi đơn giản hơn Bull Board (không có biểu đồ, không sửa payload).                                                                                                                                                            |
| Áp dụng  | `apps/api/src/admin/`, `apps/web/app/(app)/admin/`, `apps/web/lib/{admin-actions.ts,queries/admin.ts,apps.ts}`; `packages/infra/src/redis/heartbeat.ts`; `packages/agenda/src/jobs/monitoring.ts`; `apps/worker/src/schedule/{scheduled-job.decorator.ts,schedule-reporter.service.ts,job-runner.service.ts}`; `HeartbeatModule` trong `app.module.ts` của api / socket / worker; `AGENTS.md` |

## Phương án đã cân nhắc

| Phương án                                         | Lý do không chọn                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Bull Board gắn vào api                            | Người dùng muốn khu admin chung; Bull Board chỉ xem queue, UI riêng ngoài design system                      |
| App web admin riêng (`apps/admin`)                | Thêm một app, image, domain, auth; người dùng chọn khu `/admin` trong web                                    |
| api gọi HTTP sang worker để lấy lịch / trạng thái | Worker không có route nghiệp vụ, không public (ADR 0040); worker chết thì không biết gì; Redis đã dùng chung |
| Lưu lịch sử chạy cron vào Postgres                | Chỉ cần lần chạy gần nhất; log đã có từng lần chạy                                                           |

## Nguồn

Yêu cầu của người dùng ngày 2026-12-08: thay Bull Board bằng app admin quản lý chung; chọn khu `/admin` trong web, bốn mục phase 1, khoá tài khoản làm luôn. Liên quan: [0040](0040-app-worker-va-package-agenda.md), [0036](0036-menu-cac-khu-dung-chung-section-nav.md), [0037](0037-trang-tong-quan-la-dashboard.md), [0038](0038-thong-bao-luu-db-day-qua-socket.md).
