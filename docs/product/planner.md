---
title: Planner – việc, thói quen, nhật ký, ghi chú
status: draft
applies-to: api, web, db
---

# Planner – việc, thói quen, nhật ký, ghi chú

App trong launcher (`/planner`), chỉ web (chưa có trên mobile). Ý tưởng bố cục lấy cảm hứng từ các app "theo dõi từng ngày" (dashboard hôm nay, check-in, chuỗi ngày, thói quen, nhật ký, ghi chú); chỉ phần lập kế hoạch, không có phần chi tiêu / ngân sách.

Hướng làm (bản làm lại 2027-01): một màn **Hôm nay** là trung tâm, kiểu "lên kế hoạch sáng, tổng kết tối" (giống Sunsama / Things 3); không có AI tự xếp lịch.

## 1. Menu

Sidebar chung `SectionNav` (ADR 0036).

| Nhóm     | Mục           | Đường               | Nội dung                                                                                                                                 |
| -------- | ------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Kế hoạch | Hôm nay       | `/planner`          | Trung tâm của ngày (mục 2)                                                                                                               |
| Kế hoạch | Lịch          | `/planner/calendar` | Lịch ngày / tuần / tháng, kéo thả, cột "Chưa lên lịch"                                                                                   |
| Kế hoạch | Tất cả việc   | `/planner/all`      | Tab **Bảng** (mặc định): kanban 3 cột kéo thả để đổi trạng thái; tab **Danh sách** (`?view=list`): bảng tìm, sắp xếp, lọc, nhân đôi, xoá |
| Kế hoạch | Nhìn lại tuần | `/planner/review`   | Báo cáo Markdown của tuần (sao chép / tải .md), việc xong mỗi ngày (14 ngày), nhật ký thay đổi có hoàn tác                               |
| Mỗi ngày | Thói quen     | `/planner/habits`   | Thói quen, đánh dấu 7 ngày gần nhất, chuỗi ngày                                                                                          |
| Mỗi ngày | Nhật ký       | `/planner/journal`  | Trang nhật ký theo ngày, tâm trạng, câu gợi ý; tìm và lọc                                                                                |
| Mỗi ngày | Ghi chú       | `/planner/notes`    | Ghi chú dạng thẻ, nhãn, ghim; tìm và lọc                                                                                                 |

Link cũ chuyển hướng (`next.config.js`, giữ query): `/planner/tasks` và `/planner?view=…` → `/planner/calendar`, `/planner/list` → `/planner/all`, `/planner/report`, `/planner/activity` → `/planner/review`. Kanban không còn trong Lịch; mẫu kế hoạch (Tuần làm việc, Sprint, Tuần ôn thi) đã bỏ.

## 2. Hôm nay

`GET /api/planner/dashboard` (ADR 0037) + việc hôm nay và Hộp thư từ `GET /api/planner/tasks?from=<hôm nay>&to=<hôm nay>` (cập nhật lạc quan khi tick / kéo). Ngày tính theo giờ Việt Nam.

- Lời chào theo buổi, "x/y việc xong", nút "Mở lịch".
- **Thêm việc nhanh**: một dòng tiếng Việt thành một việc ("họp nhóm 9h sáng mai !cao", "chạy bộ mỗi ngày 6h": ngày, giờ, thời lượng, ưu tiên, lặp lại; hiện "Tôi hiểu:" trước khi thêm). Luật cố định, không dùng AI. Không nói ngày → vào Hộp thư; có lặp lại mà không nói ngày → bắt đầu hôm nay.
- 4 số: việc hôm nay (xong / tổng), quá hạn, thói quen hôm nay, chuỗi ngày (hiện tại, dài nhất).
- **Quá hạn** (chỉ hiện khi có): việc chưa xong có ngày trước hôm nay; nút "Hôm nay" từng việc và **Dời hết sang hôm nay** (`POST /planner/tasks/roll-over`, mỗi việc một dòng trong nhật ký thay đổi).
- **Kế hoạch hôm nay**: việc của hôm nay theo giờ; tick xong / mở lại, bấm tên để sửa; biểu tượng lặp lại.
- **Hộp thư**: việc chưa có ngày; nút "Hôm nay", hoặc kéo vào **Lịch hôm nay**.
- **Lịch hôm nay** (cột phải): khung giờ của hôm nay như lịch ngày; thả việc vào một giờ hoặc "Cả ngày", kéo mép dưới đổi thời lượng, nhấp đúp thêm việc.
- **Thói quen hôm nay**: đánh dấu tại chỗ, kèm số ngày liền.
- **Ở các app khác**: việc hôm nay của Lingo và Studio, lấy từ app gốc (mục 7).
- **Tổng kết ngày**: tâm trạng Tốt / Ổn / Mệt và một dòng; lưu thành trang nhật ký của hôm nay, đã có thì sửa trang đó (mới nhất của hôm nay).

**Chuỗi ngày**: một ngày được tính khi có ít nhất một việc xong, hoặc một thói quen được đánh dấu, hoặc một trang nhật ký. Chuỗi hiện tại kết thúc hôm nay, hoặc hôm qua nếu hôm nay chưa có gì (chưa đứt cho tới hết ngày).

## 3. Việc

Một việc có tên, ghi chú, trạng thái (Cần làm / Đang làm / Hoàn thành, chỉ 3), ưu tiên, ngày (trống = Hộp thư), giờ bắt đầu và thời lượng, màu, vị trí trong cột kanban, **lặp lại** (Không / Hằng ngày / Thứ 2 – 6 / Hằng tuần / Hằng tháng). Chuyển sang Hoàn thành thì lưu thời điểm xong; đã xong rồi (sắp xếp lại trong cột) thì giữ nguyên; rời Hoàn thành thì xoá.

- **Lặp lại**: lần đầu một việc lặp lại chuyển sang Hoàn thành, API tạo việc mới ở ngày kế tiếp (tính từ ngày của việc, không có ngày thì từ hôm nay; hằng tháng ngày 31 → ngày cuối tháng sau; thứ 2 – 6 bỏ qua thứ 7, CN) và chuyển quy tắc lặp sang việc mới (việc đã xong thôi lặp). Mở lại rồi xong lần nữa không tạo bản thứ hai. Việc mới có một dòng "đã thêm" trong nhật ký thay đổi (hoàn tác được riêng).
- **Bảng (Tất cả việc)**: mọi việc chưa xong, bất kể ngày, cộng việc xong trong 14 ngày gần nhất (`GET /planner/tasks/board`).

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

Ctrl/⌘+K mở bảng lệnh (đi tới trang, tìm việc trong tab Danh sách). Khi không gõ: `N` thêm việc, `T` Hôm nay, `1` / `2` / `3` lịch ngày / tuần / tháng.

### Hoạt động và hoàn tác

Mỗi lần thêm / sửa / xoá việc ghi một dòng (`planner_activity`, trước và sau). Hoàn tác đưa việc về như cũ (khôi phục cả việc đã xoá); mỗi dòng hoàn tác được một lần. Sắp xếp lại trong cột Kanban không ghi.

## 7. Hôm nay ở mọi app và nhắc nhở

Planner là trung tâm của ngày (ADR 0039): mỗi app tự báo việc hôm nay của nó, Planner gom lại. Planner không chép việc của app khác thành việc của mình; app gốc quyết định khi nào một dòng là xong.

| App     | Dòng                                                       | Xong khi                                             | Mở trang               |
| ------- | ---------------------------------------------------------- | ---------------------------------------------------- | ---------------------- |
| Planner | "N việc hôm nay" (xong / tổng), nếu hôm nay có việc        | mọi việc của hôm nay đã xong                         | `/planner`             |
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
| `GET /planner/dashboard`                          | Số liệu màn Hôm nay (kèm `overdue`, `agenda`)                        |
| `GET /planner/agenda`                             | Việc hôm nay của mọi app (mục 7)                                     |
| `GET /planner/tasks/board`                        | Bảng kanban: mọi việc chưa xong + việc xong trong 14 ngày            |
| `POST /planner/tasks/roll-over`                   | Dời mọi việc chưa xong của các ngày trước sang hôm nay (`{ moved }`) |
| `GET /planner/tasks/list`                         | Việc dạng bảng (`ListQueryDto`: `keyword`, `filter[status            | priority | date]`) |
| `POST /planner/tasks/:id/duplicate`               | Nhân đôi việc                                                        |
| `GET /planner/activity`, `POST …/:id/undo`        | Nhật ký thay đổi, hoàn tác                                           |
| `GET/POST /planner/tasks`, `PATCH/DELETE …/:id`   | Việc (khoảng ngày `?from&to` tối đa 62 ngày + việc chưa lên lịch)    |
| `GET/POST /planner/habits`, `PATCH/DELETE …/:id`  | Thói quen, kèm mọi ngày đã đánh dấu và chuỗi ngày                    |
| `PUT/DELETE /planner/habits/:id/checks/:date`     | Đánh dấu / bỏ đánh dấu một ngày (`yyyy-MM-dd`)                       |
| `GET/POST /planner/journal`, `PATCH/DELETE …/:id` | Nhật ký (`ListQueryDto`: `keyword`, `filter[mood]`, `sortBy`)        |
| `GET/POST /planner/notes`, `PATCH/DELETE …/:id`   | Ghi chú (`ListQueryDto`: `keyword`, `filter[tag]`, `filter[pinned]`) |

## 9. Chưa làm

Mục tiêu (nối với mục tiêu thi của Lingo), thói quen tự tích từ app khác, khung giờ cố định (routine), nhắc theo giờ của từng việc, trang cài đặt nhắc nhở, lặp lại tuỳ ý (mỗi N ngày, thứ cụ thể), trạng thái thứ 4 (Đang chờ), số đếm trên menu, app mobile.
