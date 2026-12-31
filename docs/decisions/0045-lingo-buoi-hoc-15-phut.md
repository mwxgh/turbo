---
title: '0045: Buổi học 15 phút mỗi ngày của Lingo dựng từ dữ liệu sẵn có, chỉ lưu phần đã xong'
status: reviewed
decision: accepted
date: 2026-12-30
---

# 0045: Buổi học 15 phút mỗi ngày của Lingo dựng từ dữ liệu sẵn có, chỉ lưu phần đã xong

## Bối cảnh

Chủ repo muốn Lingo là nơi học ngoại ngữ hằng ngày. Khoá Tiếng Anh cơ bản có bài học, luyện tập và từ vựng, nhưng người học phải tự chọn việc mỗi ngày, và chưa có chỗ nói hoặc viết.

## Quyết định

`/lingo/today?exam=<code>` là buổi học khoảng 15 phút, chỉ cho khoá `COURSE` ([0044](0044-lingo-chon-ngon-ngu-roi-khoa-hoc.md)). Bốn phần theo thứ tự:

| Phần    | Nội dung                                                                       | Nguồn                                |
| ------- | ------------------------------------------------------------------------------ | ------------------------------------ |
| `WORDS` | Tối đa 12 thẻ (tối đa 6 từ mới): nhìn nghĩa, gõ từ. Đúng = Good, sai = Again   | Hàng đợi FSRS (`VocabService.queue`) |
| `INPUT` | Một đoạn nghe hoặc đọc, đổi theo ngày                                          | Bài luyện nhanh (`LingoAttempt`)     |
| `WRITE` | Nói hoặc viết 2–3 câu với 3 từ vừa ôn, AI sửa                                  | `ArkModel`                           |
| `FIX`   | 2 câu sai từ hôm trước; chưa có câu sai thì 3 câu ngữ pháp của bài học kế tiếp | `LingoAnswer`, giáo trình            |

- Nội dung buổi học tính lại mỗi lần mở. Bảng `LingoDailySession` chỉ lưu phần đã xong, bài viết và phần sửa của ngày đó.
- Phần không có nội dung thì bỏ qua, không chặn buổi học. AI lỗi hoặc chưa cấu hình thì bài viết vẫn được lưu, và hiện câu mẫu để tự so.
- Giọng nói do trình duyệt chuyển thành chữ (Web Speech API). Server không nhận và không lưu âm thanh.

## Hệ quả

| Loại     | Nội dung                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Không cần soạn buổi học; kết quả vào chung lịch ôn, lịch sử và sổ câu sai; đổi thiết bị vẫn học tiếp được                             |
| Đánh đổi | Không chấm phát âm. Trình duyệt có thể gửi giọng nói tới dịch vụ của hãng; có trình duyệt không hỗ trợ. Mỗi bài viết tốn token của AI |
| Áp dụng  | `apps/api/src/lingo/daily.service.ts`, `apps/web/app/(app)/lingo/today/`                                                              |

## Phương án đã cân nhắc

| Phương án                              | Lý do không chọn                                                |
| -------------------------------------- | --------------------------------------------------------------- |
| Soạn sẵn từng buổi học                 | Tốn công soạn; không theo từ và câu mà từng người còn yếu       |
| Lưu cả danh sách thẻ, câu hỏi của buổi | Thêm bảng và phải đồng bộ với lịch ôn, trong khi tính lại là đủ |
| Dẫn sang trang Ôn từ, Luyện tập sẵn có | Rời trang giữa buổi, dễ bỏ dở; chưa có thẻ gõ từ và phần viết   |

## Nguồn

- Yêu cầu của chủ repo, 2026-12-30
