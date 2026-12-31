---
title: Studio – học lập trình
status: draft
applies-to: api, web, db, agenda
---

# Studio – học lập trình

App trong launcher (`/studio`): nơi học lập trình theo lộ trình, mỗi ngày một bài, rồi ôn lại đúng lúc sắp quên. Bộ sinh project cũ đã bỏ (ADR 0046).

## 1. Menu

| Mục       | Đường              | Nội dung                                                                                  |
| --------- | ------------------ | ----------------------------------------------------------------------------------------- |
| Tổng quan | `/studio`          | Thẻ "Học tiếp" (bài kế tiếp), cần ôn hôm nay, chuỗi ngày học, lộ trình, bài xong mỗi ngày |
| Lộ trình  | `/studio/roadmaps` | Frontend, Backend…: các bước theo thứ tự, mỗi bước một chủ đề                             |
| Thư viện  | `/studio/library`  | Mọi chủ đề, chia nhóm; tab theo nhóm (`?category=`), ô tìm (`?q=`)                        |
| Ôn tập    | `/studio/review`   | Quiz của các bài đến hạn ôn, từng bài một                                                 |

Menu là sidebar bên trái (ADR 0036). Trang chủ đề `/studio/tracks/<slug>` và bài `/studio/tracks/<slug>/<bài>` mở từ các trang trên.

Link cũ vẫn chạy (`next.config.js`): `/studio/languages`, `/studio/frameworks`… → `/studio/library?category=…`; `/studio/generator` → `/studio`.

### Luồng học

1. **Tổng quan** chỉ một việc chính: thẻ "Học tiếp" mở bài kế tiếp. Bài kế tiếp = bài đầu tiên chưa xong trong lộ trình chứa chủ đề người học đụng tới gần nhất (không thuộc lộ trình nào thì trong chính chủ đề đó). Chưa học gì, hoặc đã đi hết lộ trình đó, thì thẻ mời chọn một lộ trình.
2. **Bài học**: thanh "Bài 3/12 · còn 1 giờ 5 phút" (thời lượng các bài chưa xong của chủ đề), nội dung Markdown, mục lục "Trong bài này" bên phải (lấy từ tiêu đề h2/h3, chỉ hiện trên màn rộng khi có từ 2 tiêu đề), quiz cuối bài. Quiz đạt thì hiện ngay nút "Bài tiếp". Không làm quiz thì nút "Xong, sang bài tiếp" vừa đánh dấu xong vừa mở bài sau.
3. **Ôn tập** (mục 4) nhắc lại bài đã học; số bài cần ôn hiện ở Tổng quan và trong "Hôm nay" của Planner.

## 2. Mô hình

```
Roadmap (Frontend)  → Step (thứ tự, mô tả) → Track? (một chủ đề)
Track (TypeScript, nhóm LANGUAGE) → Lesson (Markdown, thời lượng, cấp độ) → QuizQuestion (một đáp án đúng)
Track (Next.js, nhóm FRAMEWORK) ↔ Track (TypeScript, JavaScript: nhóm LANGUAGE), nhiều-nhiều, có thứ tự
Progress (người học × bài): đã xong lúc nào, điểm quiz cao nhất, lịch ôn (reviewStage, reviewAt)
```

- Chỉ nội dung `PUBLISHED` hiện cho người học.
- Mỗi bài có cấp độ: Cơ bản (`BASIC`), Trung cấp (`INTERMEDIATE`), Nâng cao (`ADVANCED`). Một môn (ví dụ JavaScript) là **một** chủ đề chứa mọi cấp; trang chủ đề chia bài thành từng mục theo cấp, từ dễ tới khó, đánh số liên tục. Thẻ chủ đề hiện tiến độ riêng của từng cấp. Không tách môn thành nhiều chủ đề theo cấp.
- Một bài tính là xong khi người học bấm "Đã học xong" hoặc làm quiz đúng từ 70% trở lên.
- Tiến độ của chủ đề hoặc lộ trình = số bài đã xong / số bài đã xuất bản trong đó.
- Đáp án và giải thích chỉ gửi về sau khi người học nộp quiz.

### Framework và ngôn ngữ

Một chủ đề nhóm Framework gắn với một hoặc nhiều chủ đề nhóm Ngôn ngữ mà nó dùng, ngôn ngữ chính đứng đầu (Next.js → TypeScript, JavaScript). Một ngôn ngữ có thể có nhiều framework. Chỉ chủ đề Framework mới có ngôn ngữ, và chỉ chủ đề Ngôn ngữ mới được gắn vào.

| Trang            | Hiện                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------- |
| Thư viện         | Thẻ framework có nhãn ngôn ngữ; ô tìm khớp cả tên ngôn ngữ ("javascript" ra cả React)  |
| Chủ đề framework | Mục "Cần biết trước": thẻ các ngôn ngữ của nó (kèm tiến độ), đặt trước danh sách bài   |
| Chủ đề ngôn ngữ  | Mục "Framework dùng …": thẻ các framework viết bằng ngôn ngữ đó, đặt sau danh sách bài |

Chỉ hiện chủ đề đã `PUBLISHED`. Ô tìm không phân biệt dấu ("co so du lieu" ra "Cơ sở dữ liệu").

## 3. Lộ trình

Trang một lộ trình là một đường đánh số từ trên xuống:

- Đầu trang: tiến độ, thời gian còn lại (tổng phút các bài chưa xong), nút "Bắt đầu" / "Học tiếp: <bài>".
- Bước đang học (chứa bài kế tiếp) có nhãn **Bạn đang ở đây** và mở sẵn danh sách bài (trạng thái đã xong / đang học / chưa học, số phút). Bước khác gập lại, bấm để mở. Bước đã xong có dấu tích.
- Bước chưa có bài hiện khung nét đứt "Chưa có bài cho bước này".

## 4. Ôn tập

Nhắc lại bài đã học theo khoảng cách giãn dần (spaced repetition), dùng lại quiz của bài.

- Bài vừa xong (bấm "đã học xong" hoặc quiz đạt) được hẹn ôn vào **ngày mai**.
- Mỗi lần ôn đạt (đúng từ 70%), lần sau xa hơn: 1 → 3 → 7 → 14 → 30 → 60 ngày (rồi giữ 60). Ôn chưa đạt thì về lại 1 ngày.
- Một lượt ôn lấy tối đa 5 bài đến hạn, quá hạn lâu nhất trước; chỉ bài có quiz. Trả lời một lần, không "Làm lại". Hết lượt thì tải lượt sau nếu còn bài đến hạn.
- Không còn gì đến hạn: báo ngày ôn kế tiếp.
- Bỏ đánh dấu "đã học" thì bỏ luôn lịch ôn. Đánh dấu lại giữ ngày xong đầu tiên và lịch ôn cũ.
- Bài đã xong trước khi có Ôn tập được hẹn ôn từ ngày sau ngày xong (migration `studio_review`), nên lần đầu có thể có nhiều bài đến hạn; mỗi lượt vẫn chỉ 5 bài.
- Planner: nguồn agenda của Studio thêm mục "Ôn tập Studio: N bài" (link `/studio/review`) khi có bài đến hạn, cho người đã học trong 7 ngày gần nhất.
- API: `GET /api/studio/review` (lượt ôn: `due`, `lessons` kèm câu hỏi không có đáp án, `upcoming`), `POST /api/studio/review/:lessonId` (`{ answers }` → chấm, dời lịch, trả `nextReviewAt`).

Chuỗi ngày học (Tổng quan): ngày (giờ Việt Nam) có ít nhất một bài được học xong hoặc được mở / làm quiz; tính tới hôm nay, hoặc tới hôm qua (chưa mất chuỗi cho tới hết hôm nay). Hiện kỷ lục và 7 ngày gần nhất.

## 5. Nội dung

- Tiếng Việt, ví dụ code thật, tự viết (không chép sách hay khoá học).
- Lộ trình (Frontend, Backend, Full Stack, DevOps, Khoa học máy tính) tham khảo cách chia bước phổ biến của [roadmap.sh](https://roadmap.sh). License của roadmap.sh không cho dùng lại nội dung, nên chỉ lấy thứ tự chủ đề, mọi chữ đều tự viết.
- Chủ đề chưa có bài được nạp ở trạng thái `DRAFT`: bước lộ trình vẫn hiện nhưng chưa có link, cho tới khi soạn bài và xuất bản.
- Nội dung chỉ nằm trong DB (ADR 0032): file JSON ngoài repo → audit → `pnpm --filter api content:import <file>` vào DB local, rồi prod. Chạy lại cập nhật theo slug.
- Chủ đề framework trong file nội dung ghi `"languages": ["typescript", "javascript"]` (slug, ngôn ngữ chính đầu tiên); ngôn ngữ có thể nằm trong cùng file hoặc đã có trong DB. Có trường này thì thay cả danh sách cũ, bỏ trường này thì giữ nguyên. API Quản lý dùng `languageIds` (id).
- Một ví dụ viết bằng nhiều ngôn ngữ thì hiện thành tab để so sánh: đặt các khối code liền nhau và ghi `tab` sau tên ngôn ngữ (` ```go tab `). Khối không có `tab` giữ nguyên, kể cả khi nằm liền nhau (code + lệnh shell). Ngôn ngữ người học chọn được nhớ cho mọi nhóm tab.
- Sửa, thêm bài: API quản lý (`/api/studio/admin/*`, chỉ admin) hoặc `content:import` ([ADR 0029](../decisions/0029-noi-dung-studio-trong-db.md)).

## 6. Phạm vi

| Đã có                                                    | Sau                                           |
| -------------------------------------------------------- | --------------------------------------------- |
| Lộ trình, thư viện, bài, quiz, tiến độ, ôn tập giãn cách | Bài tập code chạy trong trình duyệt           |
| API quản lý: chủ đề, bài, quiz, lộ trình                 | AI sinh nháp bài và quiz                      |
|                                                          | Tìm theo tên bài (hiện chỉ tìm chủ đề)        |
|                                                          | Hỏi AI (dùng chung model với Lingo, ADR 0017) |
