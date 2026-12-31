---
title: '0046: Bỏ bộ sinh project của Studio, Studio chỉ còn là nơi học'
status: reviewed
decision: accepted
date: 2027-01-01
---

# 0046: Bỏ bộ sinh project của Studio, Studio chỉ còn là nơi học

## Bối cảnh

- ADR 0018 đặt bộ sinh project (chọn backend / ORM / database / frontend → tải zip) trong `apps/api/src/studio/scaffold/`, kèm script kiểm chứng `studio:verify`.
- Chủ repo muốn Studio là trang học lập trình, làm lại giao diện và luồng học, và yêu cầu bỏ mục "Tạo project".
- Bộ sinh project là phần lớn nhất của module Studio (khoảng 30 file layer + template), kéo theo `jszip` và Prettier trong runtime của api, và phải giữ phiên bản thư viện của project sinh ra luôn mới.

## Quyết định

- Xoá bộ sinh project: `scaffold/`, `StudioController` / `StudioService` (`/api/studio/options|preview|generate`), DTO, script `studio:verify` và kết quả của nó, trang `/studio/generator`, test api e2e và Playwright của nó. Bỏ `jszip` khỏi api và catalog; Prettier ở api không còn dùng lúc chạy.
- `/studio/generator` chuyển hướng về `/studio` (`next.config.js`).
- Studio chỉ còn phần học (`LearnController`, `AdminLearnController`), xem `docs/product/studio.md`.

## Hệ quả

- API nhẹ hơn, bớt một dependency chạy thật; không còn phải cập nhật phiên bản trong template.
- Ai cần khởi tạo project dùng CLI chính thức của từng framework; Studio không sinh code nữa.
- Muốn có lại thì phải làm từ đầu (lịch sử git còn code ở tag `v0.27.0`).

Thay thế [ADR 0018](0018-studio-scaffold-nam-trong-api.md).
