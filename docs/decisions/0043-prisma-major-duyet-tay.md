---
title: '0043: Major của Prisma không tự merge, chờ duyệt tay'
status: reviewed
decision: accepted
date: 2026-12-30
---

# 0043: Major của Prisma không tự merge, chờ duyệt tay

Bổ sung một ngoại lệ cho [0035](0035-renovate-tu-merge-ca-major.md). Các phần khác của 0035 giữ nguyên.

## Bối cảnh

[0035](0035-renovate-tu-merge-ca-major.md) cho Renovate tự merge mọi major khi CI xanh, trừ Node, Docker image, pnpm / turbo và Expo. Ngày 2026-12-30, Dependency Dashboard có `prisma` v8 đang chờ lịch, tức là sẽ tự merge vào `develop` nếu CI xanh.

- `api` và `worker` đọc ghi Postgres qua Prisma (`@repo/db`): lỗi hành vi mà test không phủ có thể ảnh hưởng tới dữ liệu.
- CI không chạy Playwright (`apps/e2e`), nên luồng trên trình duyệt chưa được kiểm tra khi PR xanh.
- Dashboard chỉ ghi `prisma` trong bản v8, không ghi `@prisma/client`. Catalog đang giữ `prisma` và các gói `@prisma/*` cùng một version.

## Quyết định

Major của `prisma` và `@prisma/*` **KHÔNG ĐƯỢC** tự merge: chờ duyệt ở Dependency Dashboard rồi merge tay. Bản minor / patch vẫn tự merge theo 0035.

## Hệ quả

| Loại     | Nội dung                                                                                 |
| -------- | ---------------------------------------------------------------------------------------- |
| Được     | Có người đọc hướng dẫn nâng cấp và chạy e2e ở local trước khi major Prisma vào `develop` |
| Đánh đổi | Thêm một loại PR phải duyệt và merge tay                                                 |
| Áp dụng  | `renovate.json5` (packageRules major / prisma); kiểm tra bằng `pnpm renovate:check`      |

## Phương án đã cân nhắc

| Phương án                        | Lý do không chọn                                                     |
| -------------------------------- | -------------------------------------------------------------------- |
| Giữ 0035 (Prisma major tự merge) | CI xanh chưa phủ luồng trên trình duyệt, trong khi Prisma là tầng DB |
| Tắt hẳn major của Prisma         | Không còn thấy bản mới ở Dependency Dashboard                        |

## Nguồn

- `renovate.json5`, `pnpm-workspace.yaml` (catalog)
- Issue #85 (Dependency Dashboard), xem ngày 2026-12-30
