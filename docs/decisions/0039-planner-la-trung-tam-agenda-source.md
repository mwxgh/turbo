---
title: '0039: Planner là trung tâm: mỗi app báo việc trong ngày qua một AgendaSource'
status: draft
decision: accepted
date: 2026-12-07
---

# 0039: Planner là trung tâm: mỗi app báo việc trong ngày qua một AgendaSource

## Bối cảnh

- Người dùng muốn Planner là app trung tâm, nhắc cả việc của app khác: ôn từ vựng Lingo, học Studio, sau này là bài tập của app Train (chưa có code).
- Trước quyết định này, mỗi app tự nhắc trong `apps/api/src/notifications/reminders.service.ts`. Có ba cron riêng: 07:30 cho việc Planner, 19:00 cho thẻ Lingo đến hạn, 19:00 cho chuỗi ngày học Studio. Một người có thể nhận ba tin rời, và không trang nào cho thấy cả ngày ở mọi app.
- Dữ liệu "đến hạn" đã có ở app gốc: `LingoCardState.due` (FSRS), `StudioProgress`, `PlannerTask.date`.
- `LingoModule` và `StudioModule` import `NotificationsModule`. Nếu đặt phần gom việc trong `NotificationsModule` thì module này phải import ngược Lingo và Studio, thành vòng import.
- `docs/product/lingo.md` ghi rằng mục tiêu, streak và nhắc học chỉ tách ra package khi có app thứ hai thật sự cần.

## Quyết định

Planner gom việc trong ngày của mọi app. Mỗi app **tự** khai báo việc của mình bằng một `AgendaSource` (`apps/api/src/planner/agenda.ts`):

```ts
interface AgendaSource {
  /** Users who may have something today: the reminders ask only them. */
  users(now: Date): Promise<string[]>
  /** What the user has to do today in this app, done or not. */
  today(userId: string, now: Date): Promise<AgendaItem[]>
}
```

- Mỗi app có một source trong thư mục của nó (`lingo/lingo.agenda.ts`, `studio/studio.agenda.ts`, `planner/planner.agenda.ts`). Module của app **PHẢI** export source đó. `PlannerModule` import các module này và nhận danh sách qua token `AGENDA_SOURCES`, tạo bằng `useFactory` + `inject`.
- Source **PHẢI** đọc dữ liệu của chính app đó, vì app gốc vẫn là nguồn sự thật. Planner **KHÔNG ĐƯỢC** chép việc của app khác vào `PlannerTask`. Một mục tính là xong khi app gốc trả `done: true` (ví dụ Lingo hết thẻ đến hạn mà hôm nay đã ôn).
- Nhắc nhở hằng ngày nằm trong `planner/reminders.service.ts` và chỉ đọc từ các source. Lúc 07:30 gửi **một** tin tổng hợp những gì cần làm hôm nay. Lúc 19:00 gửi **một** tin cho những mục còn dở. App mới **KHÔNG ĐƯỢC** tự thêm cron nhắc riêng mà chỉ thêm một source.
- `GET /planner/agenda` trả các mục của hôm nay, dùng cho thẻ "Hôm nay" ở launcher `/`. `GET /planner/dashboard` có thêm trường `agenda` (ADR 0037: mỗi khu một endpoint tổng hợp).

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                                                                        |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Mỗi ngày tối đa hai tin nhắc thay cho ba tin rời. Launcher và dashboard Planner thấy được việc của mọi app. Thêm app Train chỉ cần thêm một source.                                                                                                             |
| Đánh đổi | Nhắc nhở gọi `today()` cho từng người (vài truy vấn mỗi source mỗi người), không gom theo `groupBy` như trước. Với số người dùng hiện tại thì chấp nhận được; khi nhiều người thì thêm hàm lấy theo lô vào hợp đồng. `PlannerModule` phụ thuộc Lingo và Studio. |
| Áp dụng  | `apps/api/src/planner/agenda.ts`, `agenda.service.ts`, `reminders.service.ts`, các `*.agenda.ts`; quy tắc trong `AGENTS.md`; `docs/product/planner.md`, `docs/product/notifications.md`                                                                         |

## Phương án đã cân nhắc

| Phương án                                                                                     | Lý do không chọn                                                                                                                                                 |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tạo `PlannerTask` thật cho việc của app khác                                                  | Hai nơi giữ cùng một trạng thái, phải đồng bộ khi làm xong ở app gốc. Giai đoạn 1 chỉ hiển thị; người dùng chưa chốt có tạo việc thật ở giai đoạn sau hay không. |
| Đặt phần gom việc trong `NotificationsModule`                                                 | Thành vòng import Notifications → Lingo → Notifications.                                                                                                         |
| Một registry để các module tự `register()` lúc khởi động, hoặc `DiscoveryService` + decorator | Thêm cơ chế mà chỉ có ba source. `useFactory` + `inject` liệt kê rõ ràng, đủ dùng.                                                                               |
| Tách mục tiêu / streak / nhắc ra package ngay                                                 | Chưa có app thứ hai (Train) dùng thật (`docs/product/lingo.md`).                                                                                                 |

## Nguồn

Yêu cầu của người dùng ngày 2026-12-07 ("Planner như một app trung tâm, nhắc tôi làm việc của app khác"), giai đoạn 1 của bản gợi ý cùng ngày. Thông báo: [0038](0038-thong-bao-luu-db-day-qua-socket.md). Dashboard: [0037](0037-trang-tong-quan-la-dashboard.md).
