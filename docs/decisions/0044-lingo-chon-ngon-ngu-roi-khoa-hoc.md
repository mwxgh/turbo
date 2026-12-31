---
title: '0044: Lingo mở bằng bước chọn ngôn ngữ, rồi khoá học'
status: reviewed
decision: accepted
date: 2026-12-30
---

# 0044: Lingo mở bằng bước chọn ngôn ngữ, rồi khoá học

Sửa phần Lingo của [0037](0037-trang-tong-quan-la-dashboard.md). Các phần khác của 0037 giữ nguyên.

## Bối cảnh

[0037](0037-trang-tong-quan-la-dashboard.md) cho `/lingo` mở thẳng dashboard TOEIC. Chủ repo muốn Lingo là nơi học ngoại ngữ hằng ngày: tiếng Anh (cơ bản, TOEIC, IELTS), rồi tiếng Trung, tiếng Nhật. Khi đó TOEIC chỉ là một khoá trong số đó.

## Quyết định

`/lingo` có ba trạng thái theo query:

| URL                  | Nội dung                                                              |
| -------------------- | --------------------------------------------------------------------- |
| `/lingo`             | Chọn ngôn ngữ; có nút "Học tiếp" khoá mở gần nhất                     |
| `/lingo?lang=en`     | Chọn khoá của ngôn ngữ đó; khoá chưa mở vẫn hiện, ghi "Đang chuẩn bị" |
| `/lingo?exam=<code>` | Dashboard của khoá (0037); khoá chưa mở thì về `/lingo`               |

- Khoá học là một mục trong `EXAMS` của api (`language`, `available`), kể cả khoá không phải kỳ thi (`EN_BASIC`). Web chỉ giữ tên và ký tự của ngôn ngữ (`LANGUAGES`, `apps/web/lib/lingo.ts`).
- Khoá mở gần nhất lưu ở cookie `lingo_course` của trình duyệt, không lưu trong DB.

## Hệ quả

| Loại     | Nội dung                                                                                    |
| -------- | ------------------------------------------------------------------------------------------- |
| Được     | Thêm ngôn ngữ hay khoá không đổi route; link cũ trong thông báo vẫn chạy                    |
| Đánh đổi | "Học tiếp" không theo người dùng sang thiết bị khác. Lần đầu vào TOEIC tốn thêm hai lần bấm |
| Áp dụng  | `apps/web/app/(app)/lingo/page.tsx`, `lingo-nav.tsx`, `apps/api/src/lingo/specs/index.ts`   |

`ExamSpec.kind` phân biệt `EXAM` (có đề, điểm quy đổi, lộ trình) và `COURSE` (chỉ có bài học, luyện tập, từ vựng). Menu và dashboard theo `kind`. Trang có khoá trong URL (`?exam=` hoặc `/lingo/<code>`) quyết định menu; trang không có (Lịch sử, Hỏi AI) dùng khoá mở gần nhất. Lộ trình vẫn chỉ có cho TOEIC (`DEFAULT_EXAM`).

## Phương án đã cân nhắc

| Phương án                         | Lý do không chọn                                                    |
| --------------------------------- | ------------------------------------------------------------------- |
| Đường dẫn mới `/lingo/en/toeic/…` | Phải chuyển hầu hết trang Lingo và redirect link cũ trong thông báo |
| Giữ `/lingo` là dashboard TOEIC   | Không có chỗ cho ngôn ngữ và khoá khác                              |

## Nguồn

- Yêu cầu của chủ repo, 2026-12-30
- [0037](0037-trang-tong-quan-la-dashboard.md)
