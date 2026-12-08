---
title: Planner – việc, thói quen, nhật ký, ghi chú
status: draft
applies-to: api, web, db
---

# Planner – việc, thói quen, nhật ký, ghi chú

App trong launcher (`/planner`), chỉ web (chưa có trên mobile). Ý tưởng bố cục lấy cảm hứng từ các app "theo dõi từng ngày" (dashboard hôm nay, check-in, chuỗi ngày, thói quen, nhật ký, ghi chú); chỉ phần lập kế hoạch, không có phần chi tiêu / ngân sách.

## 1. Menu

Sidebar chung `SectionNav` (ADR 0036).

| Nhóm     | Mục           | Đường               | Nội dung                                                                                                                                           |
| -------- | ------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kế hoạch | Tổng quan     | `/planner`          | Dashboard (mục 2)                                                                                                                                  |
| Kế hoạch | Lịch & Kanban | `/planner/tasks`    | Lịch ngày / tuần / tháng, kanban kéo thả, việc chưa lên lịch                                                                                       |
| Theo dõi | Danh sách     | `/planner/list`     | Mọi việc dạng bảng: tìm, sắp xếp, lọc, nhân đôi, xoá                                                                                               |
| Theo dõi | Hoạt động     | `/planner/activity` | Nhật ký thay đổi, hoàn tác từng thay đổi                                                                                                           |
| Theo dõi | Báo cáo tuần  | `/planner/report`   | Báo cáo Markdown của tuần: đã xong, đang làm, còn dở từ trước (việc đang làm có ngày trước tuần hoặc chưa lên lịch), chưa xong; sao chép / tải .md |
| Mỗi ngày | Thói quen     | `/planner/habits`   | Thói quen, đánh dấu 7 ngày gần nhất, chuỗi ngày                                                                                                    |
| Mỗi ngày | Nhật ký       | `/planner/journal`  | Trang nhật ký theo ngày, tâm trạng, câu gợi ý; tìm và lọc                                                                                          |
| Mỗi ngày | Ghi chú       | `/planner/notes`    | Ghi chú dạng thẻ, nhãn, ghim; tìm và lọc                                                                                                           |

Link cũ `/planner?view=…&date=…` chuyển sang `/planner/tasks?view=…&date=…`.

## 2. Tổng quan (dashboard)

Một request `GET /api/planner/dashboard` (ADR 0037), ngày tính theo giờ Việt Nam.

- **Hôm nay bạn muốn làm gì?**: một dòng tiếng Việt thành một việc ("họp nhóm 9h sáng mai !cao": ngày, giờ, thời lượng, ưu tiên; hiện "Tôi hiểu:" trước khi thêm). Luật cố định, không dùng AI.
- **Bắt đầu từ mẫu**: Tuần làm việc, Sprint, Tuần ôn thi; một bấm thêm các việc vào lịch từ hôm nay.
- Lời chào theo buổi, nút "Lịch hôm nay".
- 4 số: việc hôm nay (xong / tổng), quá hạn (có ngày trước hôm nay, chưa xong), thói quen hôm nay (đã đánh dấu / tổng), chuỗi ngày (hiện tại, dài nhất).
- **Ở các app khác**: việc hôm nay của Lingo và Studio, lấy từ app gốc (mục 7). Bấm một dòng mở thẳng trang đó; xong ở app gốc thì dòng tự gạch.
- **Hôm nay thế nào?** (check-in): chọn tâm trạng Tốt / Ổn / Mệt và viết một dòng. Lưu thành trang nhật ký của hôm nay; đã có thì sửa trang đó (trang mới nhất của hôm nay).
- **Việc hôm nay**: đánh dấu xong / mở lại ngay tại chỗ.
- **Tuần này**: thứ Hai → Chủ nhật, mỗi ngày: việc xong / tổng, có hoạt động không, tâm trạng (trang nhật ký cuối cùng của ngày đó). Bấm một ngày mở lịch ngày đó.
- **Thói quen hôm nay**: đánh dấu tại chỗ, kèm số ngày liền.
- **Sắp tới**: tối đa 5 việc chưa xong trong 7 ngày tới.
- **Việc xong mỗi ngày**: 14 ngày gần nhất, theo thời điểm việc chuyển sang Hoàn thành (`completedAt`).
- **Ghi chú đã ghim**: tối đa 3, mới sửa trước.

**Chuỗi ngày**: một ngày được tính khi có ít nhất một việc xong, hoặc một thói quen được đánh dấu, hoặc một trang nhật ký. Chuỗi hiện tại kết thúc hôm nay, hoặc hôm qua nếu hôm nay chưa có gì (chưa đứt cho tới hết ngày).

## 3. Việc (Lịch & Kanban)

Như trước: một việc có tên, ghi chú, trạng thái (Cần làm / Đang làm / Hoàn thành), ưu tiên, ngày (trống = chưa lên lịch), giờ bắt đầu và thời lượng, màu, vị trí trong cột kanban. Mới: chuyển sang Hoàn thành thì lưu thời điểm xong; đã xong rồi (sắp xếp lại trong cột) thì giữ nguyên; rời Hoàn thành thì xoá.

## 4. Thói quen

- Tên (2–80 ký tự, không trùng trong cùng người dùng), vì sao (không bắt buộc), màu.
- Mỗi thẻ: 7 ngày gần nhất để đánh dấu hoặc sửa lại; không đánh dấu được ngày chưa tới. Đánh dấu hai lần hay bỏ đánh dấu ngày chưa đánh dấu đều không lỗi.
- Số ngày liền, dài nhất, số ngày đã làm trong 30 ngày gần đây. Xoá thói quen xoá cả các ngày đã đánh dấu.

## 5. Nhật ký

- Một trang: ngày (mặc định hôm nay, không chọn ngày tương lai), tâm trạng, tiêu đề (không bắt buộc), nội dung, câu gợi ý (không bắt buộc; "Gợi ý khác", "Dùng gợi ý").
- Danh sách mới nhất trước, 20 trang mỗi lần; tìm theo tiêu đề / nội dung, lọc theo tâm trạng; trạng thái nằm trên URL (`?keyword=&mood=&page=`).

## 6. Ghi chú

- Tiêu đề, nội dung (không được trống cả hai), nhãn (Ý tưởng, Kế hoạch, Công việc, Cá nhân hoặc không nhãn), ghim.
- Ghi chú ghim luôn đứng đầu, sau đó mới sửa trước; tìm theo tiêu đề / nội dung, lọc theo nhãn (`?keyword=&tag=&page=`).

### Phím tắt và lệnh nhanh

Ctrl/⌘+K mở bảng lệnh (đi tới trang, tìm việc). Khi không gõ: `N` thêm việc, `T` hôm nay, `2` tuần, `3` tháng, `4` Kanban.

### Hoạt động và hoàn tác

Mỗi lần thêm / sửa / xoá việc ghi một dòng (`planner_activity`, trước và sau). Hoàn tác đưa việc về như cũ (khôi phục cả việc đã xoá); mỗi dòng hoàn tác được một lần. Sắp xếp lại trong cột Kanban không ghi.

## 7. Hôm nay ở mọi app và nhắc nhở

Planner là trung tâm của ngày (ADR 0039): mỗi app tự báo việc hôm nay của nó, Planner gom lại. Planner không chép việc của app khác thành việc của mình; app gốc quyết định khi nào một dòng là xong.

| App     | Dòng                                                       | Xong khi                                             | Mở trang               |
| ------- | ---------------------------------------------------------- | ---------------------------------------------------- | ---------------------- |
| Planner | "N việc hôm nay" (xong / tổng), nếu hôm nay có việc        | mọi việc của hôm nay đã xong                         | `/planner/tasks`       |
| Planner | "N thói quen chưa tích", nếu có thói quen                  | đã tích mọi thói quen hôm nay                        | `/planner/habits`      |
| Lingo   | "N thẻ từ vựng cần ôn" (đã ôn / tổng), mọi kỳ thi          | không còn thẻ đến hạn tới lúc này (như trang ôn thẻ) | `/lingo/review`        |
| Studio  | "Học tiếp: <bài dở gần nhất>", nếu có học trong 7 ngày qua | hôm nay có hoạt động học (như chuỗi ngày học Studio) | bài đó, hoặc `/studio` |

- Hiện ở thẻ **Today** của launcher `/` (mọi app) và panel **Ở các app khác** của dashboard (trừ việc và thói quen của Planner, vốn đã có panel riêng).
- **07:30** giờ Việt Nam: một thông báo tổng hợp những dòng chưa xong, ví dụ "Hôm nay: 3 việc · 32 thẻ · 1 bài học".
- **19:00**: một thông báo cho những dòng còn dở, ví dụ "Còn dở hôm nay: 32 thẻ". Chỉ một dòng thì bấm mở thẳng trang đó, nhiều dòng thì mở `/planner`.
- Cả hai là `PLANNER_REMINDER`, mỗi người tối đa một lần mỗi buổi mỗi ngày. Không có gì còn dở thì không gửi. Xem [notifications.md](notifications.md).
- Thêm một app (ví dụ Train) vào ngày: viết một `AgendaSource` trong `packages/agenda/src/sources/` và thêm nó vào `AGENDA_SOURCES` ở `agenda.module.ts` (ADR 0040). Nhắc nhở do app `worker` gửi.

## 8. API

Mọi route cần đăng nhập, chỉ thấy dữ liệu của chính mình (id của người khác → 404), có rate limit.

| Route                                             | Nội dung                                                             |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /planner/dashboard`                          | Số liệu trang Tổng quan (kèm `agenda`)                               |
| `GET /planner/agenda`                             | Việc hôm nay của mọi app (mục 7)                                     |
| `GET /planner/tasks/list`                         | Việc dạng bảng (`ListQueryDto`: `keyword`, `filter[status            | priority | date]`) |
| `POST /planner/tasks/:id/duplicate`               | Nhân đôi việc                                                        |
| `GET /planner/activity`, `POST …/:id/undo`        | Nhật ký thay đổi, hoàn tác                                           |
| `GET/POST /planner/tasks`, `PATCH/DELETE …/:id`   | Việc (khoảng ngày `?from&to` tối đa 62 ngày + việc chưa lên lịch)    |
| `GET/POST /planner/habits`, `PATCH/DELETE …/:id`  | Thói quen, kèm mọi ngày đã đánh dấu và chuỗi ngày                    |
| `PUT/DELETE /planner/habits/:id/checks/:date`     | Đánh dấu / bỏ đánh dấu một ngày (`yyyy-MM-dd`)                       |
| `GET/POST /planner/journal`, `PATCH/DELETE …/:id` | Nhật ký (`ListQueryDto`: `keyword`, `filter[mood]`, `sortBy`)        |
| `GET/POST /planner/notes`, `PATCH/DELETE …/:id`   | Ghi chú (`ListQueryDto`: `keyword`, `filter[tag]`, `filter[pinned]`) |

## 9. Chưa làm

Mục tiêu (nối với mục tiêu thi của Lingo), thói quen tự tích từ app khác, khung giờ cố định (routine), nhắc theo giờ của từng việc, trang cài đặt nhắc nhở, việc lặp lại, số đếm trên menu, app mobile.
