---
title: '0048: Khu ra đề Lingo nằm trong menu của từng khoá'
status: reviewed
decision: accepted
date: 2027-01-01
---

# 0048: Khu ra đề Lingo nằm trong menu của từng khoá

## Bối cảnh

[ADR 0019](0019-lingo-tach-khu-ra-de-va-phong-thi.md) tách khu ra đề thành site `/teach` có sidebar riêng. Mọi trang trong đó cố định `DEFAULT_EXAM` (TOEIC), trong khi Lingo đã có nhiều khoá (`EN_BASIC`, và IELTS, HSK, JLPT đang chuẩn bị, ADR 0044). Người dùng muốn không tách riêng khu ra đề nữa: admin mở khoá nào thì ra đề cho khoá đó ngay trong menu của khoá, và menu chỉ xoay quanh khoá đang mở (không có nút "Đổi khoá học"; đổi khoá từ trang `/lingo`).

## Quyết định

- Trang ra đề nằm dưới `/lingo/<exam>/teach` (`app/(app)/lingo/[exam]/teach`): Tổng quan, Bộ đề (chỉ kỳ thi), Bài học, Ngân hàng câu hỏi, Sinh bằng AI, Nhập dữ liệu. Mã khoá lấy từ URL, **KHÔNG ĐƯỢC** cố định `DEFAULT_EXAM`. Đường dẫn dựng bằng `teachHref(exam, path)`.
- Layout **PHẢI** chặn người không phải `ADMIN` (`notFound`); api vẫn kiểm `@Roles('ADMIN')`.
- Không còn `TeachNav`: `LingoNav` thêm nhóm "Khu ra đề" của khoá đang mở khi người dùng là admin. Admin mở được cả khoá chưa mở cho học viên (từ `/lingo` › ngôn ngữ › khoá "Chưa mở · Khu ra đề"); khoá đó chỉ có nhóm "Khu ra đề" và trang báo chưa có cấu trúc đề cho tới khi spec của nó có trong api.
- Menu của khoá không có link đổi khoá.
- `/teach/...` cũ chuyển hẳn (308) sang trang tương ứng của `DEFAULT_EXAM`; app "Lingo Teach" bỏ khỏi danh sách app.

## Hệ quả

| Loại     | Nội dung                                                                                                                                            |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Thêm khoá mới không cần thêm trang ra đề; admin ra đề đúng khoá đang xem                                                                            |
| Đánh đổi | Cấu trúc đề (phần thi, dạng câu) của IELTS / HSK / JLPT vẫn phải viết trong `apps/api/src/lingo/specs` trước khi soạn được câu hỏi cho khoá đó      |
| Áp dụng  | `app/(app)/lingo/[exam]/teach`, `lingo/_components/lingo-nav.tsx`, `course-picker.tsx`, `app/(app)/teach/[[...rest]]`, `lib/lingo.ts` (`teachHref`) |

## Phương án đã cân nhắc

| Phương án                           | Lý do không chọn                                             |
| ----------------------------------- | ------------------------------------------------------------ |
| Giữ `/teach?exam=…` với ô chọn khoá | Vẫn là một site riêng; người dùng muốn ra đề trong từng khoá |

## Nguồn

Yêu cầu người dùng ngày 2027-01-01.
