---
title: '0040: Việc nền chạy trong app worker riêng; nghiệp vụ dùng chung ở @repo/agenda'
status: draft
decision: accepted
date: 2026-12-08
---

# 0040: Việc nền chạy trong app worker riêng; nghiệp vụ dùng chung ở @repo/agenda

## Bối cảnh

- Cron nhắc việc (07:30, 19:00, ADR 0039) chạy trong process `api` qua `ScheduleModule`. Mỗi instance api có scheduler riêng; chạy nhiều instance thì cron chạy nhiều lần (chỉ `dedupeKey` chặn gửi trùng).
- Người dùng định thêm hàng đợi (RabbitMQ hoặc Kafka) sau này. Consumer chạy liên tục, không nên chung process với HTTP; job nặng hoặc lỗi không được làm chậm API.
- Người dùng chọn tách hẳn một app (`apps/worker`), không chạy entry point thứ hai trong `apps/api`.
- Job nhắc việc cần `AgendaService`, AgendaSource của Planner / Lingo / Studio và `NotificationsService`, tất cả nằm trong `apps/api/src`. Một app không import được code của app khác.
- `@repo/nest-common` không chứa được phần này: `@repo/db` đã phụ thuộc `@repo/nest-common` (seed dùng `hashPassword`), mà phần này cần `PrismaService` của `@repo/db/nest`, thành vòng phụ thuộc. Theo ADR 0027, nest-common là lớp kỹ thuật (auth, logger, env, list), không chứa nghiệp vụ.

## Quyết định

- Việc nền chạy trong app **`apps/worker`** (Nest, bố cục chuẩn: `main.ts`, `app.module.ts`, `app.setup.ts`, `env.ts`, mỗi thư mục một module). Cron (`@Cron`, `ScheduleModule`) và consumer của queue **PHẢI** nằm trong worker. `api` và `socket` **KHÔNG ĐƯỢC** import `ScheduleModule`.
- Worker chỉ mở HTTP cho `GET /worker/health` (`live`, `ready`: database + Redis), dùng cho healthcheck của Docker; không có route nghiệp vụ, không có auth guard. Cổng 3003, không public.
- Nghiệp vụ mà cả api và worker cần nằm ở package **`@repo/agenda`** (`packages/agenda`, build bằng `tsc`):
  - `@repo/agenda`: `AgendaModule`, `AgendaService`, `AgendaSource` / `AgendaItem` / `AGENDA_SOURCES`, source của từng app trong `src/sources/<app>.agenda.ts`.
  - `@repo/agenda/notifications`: `NotificationsCoreModule.forRoot({ socketChannel })` (global) với `NotificationsService` (ADR 0038).
- Sửa một phần ADR 0039: AgendaSource của một app **PHẢI** đặt ở `packages/agenda/src/sources/` và đăng ký trong `AgendaModule`, không còn đặt trong thư mục app của api. Nhắc nhở hằng ngày nằm ở `apps/worker/src/schedule/jobs/planner-reminders.job.ts`. Các quy tắc khác của ADR 0039 giữ nguyên.
- Mọi cron của mọi app (Planner, Lingo, Studio, app sau này) nằm chung module `apps/worker/src/schedule/`:
  - Mỗi job **PHẢI** là một class `jobs/<app>-<việc>.job.ts`, chạy qua `JobRunner.run('<app>.<việc>', …)` (cách khai cụ thể: `@ScheduledJob`, ADR 0041), khai trong `providers` của `schedule.module.ts`.
  - `JobRunner` lo phần chung: khoá Redis `schedule:<tên>:<phút chạy>` (`SET NX EX`) để mỗi lần cron chỉ chạy một lần dù có nhiều instance worker; log thời gian chạy và kết quả; bắt lỗi, không làm sập worker. Không lấy được khoá (Redis lỗi) thì bỏ qua lần đó.
  - Job chỉ quyết định **khi nào** chạy; logic đặt trong package (`@repo/agenda`, hoặc package nghiệp vụ khác khi đủ lớn).
- Hàng đợi dùng **BullMQ** trên Redis có sẵn (`bullmq`, `@nestjs/bullmq`), client ở `@repo/infra/queue` (ADR 0028):
  - `QueueModule.forRoot({ prefix: \`${env.redisKeyPrefix}bull\` })`một lần mỗi app; kết nối là`duplicate()`của`REDIS`bỏ`keyPrefix`(BullMQ không nhận`keyPrefix`), tách môi trường bằng `prefix` của BullMQ. Mặc định: thử 3 lần (backoff 5 s, 10 s, 20 s), job xong giữ 1 ngày, job lỗi giữ 7 ngày.
  - Contract **PHẢI** khai ở một nơi, `@repo/agenda/jobs`: `QUEUES`, `JobPayloads` (tên `<app>.<việc>` → payload JSON), `JOB_QUEUES`. api thêm job bằng `JobsService.add(tên, data)` (`JobsModule.forRoot()`); không gọi `queue.add` với chuỗi tự viết.
  - Consumer nằm chung module `apps/worker/src/queue/`: mỗi queue một `processors/<queue>.processor.ts`, `@Processor(QUEUES.<queue>)` kế thừa `JobProcessor` (định tuyến theo tên job tới handler có kiểu, log thời gian và lần thử, để BullMQ retry, job không có handler thì fail ngay). Processor chỉ định tuyến; logic nằm trong package.
  - Job **PHẢI** chạy lại được an toàn (retry): dùng `dedupeKey` hoặc kiểm tra trạng thái trước khi ghi.
  - Job đầu tiên: `notifications.broadcast`. `NotificationsService.broadcast` (thông báo cho mọi người, `contentPublished`, announcement) đẩy job khi app có `JobsModule` (api), chạy ngay khi không có (worker, script). `POST /notifications/announcements` trả `{ queued: true }`.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                                                                                                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Cron chạy đúng một lần dù api có bao nhiêu instance. Job lỗi hay chậm không ảnh hưởng HTTP. Có sẵn chỗ cho consumer của queue. Image worker nhỏ hơn api (không có S3, OAuth, AI, Elasticsearch).                                                                                                                                                                  |
| Đánh đổi | Thêm một image, một container mỗi môi trường. Compose trên server không nằm trong repo: phải thêm service `worker` bằng tay **trước** khi lên bản có ADR này, nếu không sẽ mất nhắc việc. Sửa AgendaSource phải build lại package. `published` của Studio có hai bản (api `LearnService`, `studio.agenda.ts`).                                                    |
| Áp dụng  | `apps/worker`, `packages/agenda`; `apps/api/src/app.module.ts` (`NotificationsCoreModule`, không còn `ScheduleModule`); `deploy/docker-compose.yml` (service `worker`); `.github/workflows/ci.yml` (image `worker`, e2e `--filter=worker`); `testDatabaseUrl` / `migrateTestDatabase` trong `@repo/vitest-config/test-env`; `AGENTS.md`; `docs/process/deploy.md` |

## Phương án đã cân nhắc

| Phương án                                                      | Lý do không chọn                                                                        |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Giữ cron trong `api`                                           | Chạy lặp khi nhiều instance; không có chỗ cho consumer của queue                        |
| Entry point thứ hai trong `apps/api` (`worker.ts`, cùng image) | Người dùng muốn tách hẳn app; worker sẽ nạp cả module HTTP, S3, OAuth của api           |
| Đặt nghiệp vụ chung trong `@repo/nest-common`                  | Vòng phụ thuộc `@repo/db` ↔ `@repo/nest-common`; nest-common là lớp kỹ thuật (ADR 0027) |
| Worker import code của `apps/api` (`"api": "workspace:*"`)     | App phụ thuộc app; image worker kéo theo toàn bộ api                                    |
| Worker chỉ hẹn giờ rồi gọi api để làm                          | Việc vẫn chạy trong process api, không đạt mục đích tách                                |
| Worker tự viết truy vấn riêng                                  | Trùng logic với api, trái ADR 0039 (mỗi app tự đọc dữ liệu của mình)                    |

## Nguồn

Yêu cầu của người dùng ngày 2026-12-08: tách app worker riêng cho các service nền, chuẩn bị cho RabbitMQ / Kafka; chọn tên `@repo/agenda`. Liên quan: [0039](0039-planner-la-trung-tam-agenda-source.md), [0038](0038-thong-bao-luu-db-day-qua-socket.md), [0028](0028-ha-tang-mot-package-repo-infra.md), [0027](0027-auth-gop-vao-nest-common.md).
