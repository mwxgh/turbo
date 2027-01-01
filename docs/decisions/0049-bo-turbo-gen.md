---
title: '0049: Bỏ generator turbo gen, thêm mới bằng cách chép code có sẵn'
status: reviewed
decision: accepted
date: 2027-01-01
---

# 0049: Bỏ generator turbo gen, thêm mới bằng cách chép code có sẵn

## Bối cảnh

`turbo/generators` (Plop qua `@turbo/gen`) có ba generator: `pnpm gen resource` (CRUD db/api/web), `pnpm gen infra` (client hạ tầng trong `@repo/infra`, [ADR 0028](0028-ha-tang-mot-package-repo-infra.md)) và `pnpm gen package`. Template `.hbs` phải sửa theo mỗi lần đổi quy ước (AGENTS.md: "keep templates in step"), và lần cuối chỉ được sửa khi gỡ app mẫu. Người dùng muốn bỏ hẳn.

## Quyết định

- Bỏ `turbo/generators`, script `gen`, dependency `@turbo/gen`.
- Resource, package hay dịch vụ hạ tầng mới **PHẢI** chép theo code có sẵn gần nhất rồi sửa: api `apps/api/src/planner`, package node `packages/utils`, package React `packages/ui`, dịch vụ hạ tầng một thư mục trong `packages/infra/src/` (module global, token, đóng client khi tắt, health, spec, subpath export). Thay cho câu "PHẢI thêm bằng `pnpm gen infra`" của ADR 0028.

## Hệ quả

| Loại     | Nội dung                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------- |
| Được     | Không còn template phải giữ khớp với code; bớt một dependency và một bước type-check                     |
| Đánh đổi | Thêm resource tốn tay hơn, dễ sót bước (đăng ký module, list spec, test)                                 |
| Áp dụng  | `package.json`, `pnpm-workspace.yaml`, `AGENTS.md`, `README.md`, `apps/web/README.md`, `.prettierignore` |

## Phương án đã cân nhắc

| Phương án                | Lý do không chọn               |
| ------------------------ | ------------------------------ |
| Giữ và cập nhật template | Người dùng không dùng, muốn bỏ |

## Nguồn

Yêu cầu người dùng ngày 2027-01-01.
