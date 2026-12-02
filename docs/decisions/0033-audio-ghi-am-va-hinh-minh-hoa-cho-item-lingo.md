---
title: '0033: Item Lingo có audio ghi âm và hình minh hoạ, nạp kèm content:import'
status: draft
decision: accepted
date: 2026-12-02
---

# 0033: Item Lingo có audio ghi âm và hình minh hoạ, nạp kèm content:import

## Bối cảnh

- Phần Nghe đang đọc `transcript` bằng giọng của trình duyệt (ADR 0017). Cột `LingoItem.audioKey` có sẵn nhưng chưa dùng.
- Người dùng số hoá đề ETS TOEIC 2016 từ sách của giáo viên. Đề có file MP3 ghi âm thật, và một số câu Part 3, 4, 6, 7 dựa vào hình in (bảng, phiếu, bản đồ, form) (2026-12-02).
- Người dùng muốn audio nằm trên S3 / RustFS, không nằm trong code hay repo.

## Quyết định

- Item phần Nghe (spec có media `audio`) nhận `audio`: key S3 của một file ghi âm. Có `audio` thì phòng thi và trang kết quả phát file đó (URL ký tạm, như ảnh). Không có thì vẫn đọc transcript bằng trình duyệt.
- Part có `graphic: true` trong spec (TOEIC P3, P4, P6, P7) nhận `image` **tuỳ chọn**: hình in của đề. Nội dung chữ **PHẢI** vẫn đầy đủ trong `transcript` / `passage`. Ảnh Part 1 vẫn bắt buộc khi publish.
- Trong file của `content:import`, `image` / `audio` được ghi là đường dẫn file tương đối với file JSON. Script upload file lên bucket của `STORAGE_*`, với key `uploads/lingo/<sha256>.<ext>`. Cùng file thì cùng key, nên chạy lại không upload thêm.
- Nạp prod (`--remote`) **PHẢI** dùng `STORAGE_*` của prod. Script từ chối khi DB là remote mà storage vẫn là của `apps/api/.env`.
- `audio` không đi vào hash nội dung: item giữ nguyên hash khi thêm hoặc đổi audio.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Học bằng audio thật của đề; file media không vào repo; nạp lại an toàn                                                                                           |
| Đánh đổi | Audio phải được cắt sẵn theo item trước khi nạp; item đã có trong DB (cùng hash) không được gắn audio khi import lại, phải xoá item rồi nạp lại                  |
| Áp dụng  | `apps/api/src/lingo/specs/schemas.ts`, `apps/api/src/lingo/content-media.ts`, `apps/api/scripts/content-import.ts`, `ListeningPlayer` trong `question-media.tsx` |

## Phương án đã cân nhắc

| Phương án                                  | Lý do không chọn                                                              |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| Một file audio cho cả Part, gắn vào đề     | Người dùng chọn audio theo từng câu / item (nghe lại được từng câu)           |
| Chuyển bảng / hình thành chữ, không có ảnh | Mất bố cục của đề; câu Part 3, 4 dựa vào hình không có chỗ để chữ             |
| Upload audio qua trang admin từng item     | ~350 file cho 5 đề: quá chậm; import đã là đường nạp nội dung duy nhất (0032) |

## Nguồn

- Yêu cầu của người dùng, 2026-12-02: số hoá "6. ETS 2016", audio lên RustFS, cắt theo item, ảnh tuỳ chọn cho P3/P4/P6/P7.
- ADR 0017 (đọc bằng trình duyệt), ADR 0032 (nội dung chỉ trong DB).
