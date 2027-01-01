---
title: '0047: Push develop làm mới turbo cache, tag build image song song với check'
status: reviewed
decision: accepted
date: 2027-01-01
---

# 0047: Push develop làm mới turbo cache, tag build image song song với check

## Bối cảnh

Run tag v0.28.1 mất khoảng 16 phút: `check` 9 phút 20 giây (build/lint/test 6,5 phút), images khoảng 4 phút, deploy 2,5 phút.
`check` chậm vì gần như không có turbo cache: GitHub không cho tag đọc cache của PR, còn cache `turbo-develop-` (nhánh mặc định) chỉ có bản ngày 2026-11-23, vì theo [ADR 0024](0024-chi-tu-deploy-prod-dev-o-local.md) push nhánh không chạy gì.
Images lại chờ `check` xong, dù commit đó vừa qua `check` trên PR release.

## Quyết định

- Push `develop` chạy `check` rút gọn (format, build, lint, check-types, test; bỏ migration, e2e) chỉ để lưu `.turbo/cache` và cache Prettier cho PR và tag dùng lại. Đây là ngoại lệ duy nhất của "push nhánh không chạy gì" trong ADR 0024; push `develop` vẫn **KHÔNG ĐƯỢC** build image hay deploy.
- Tag `vX.Y.Z`: `images` chạy song song với `check`; `deploy` **PHẢI** chờ cả `check` và `images`.

## Hệ quả

| Loại     | Nội dung                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Được     | PR và tag khôi phục cache mới; tag không còn chờ `check` mới build image                                                                   |
| Đánh đổi | Mỗi lần merge vào `develop` tốn thêm phút CI; nếu `check` của tag fail thì `:prod` / `:latest` trên registry đã trỏ vào bản chưa qua check |
| Áp dụng  | `.github/workflows/ci.yml` (`on.push.branches`, `CACHE_ONLY`, `stage` không `needs: check`, `deploy.needs`)                                |

## Phương án đã cân nhắc

| Phương án                                 | Lý do không chọn                                                |
| ----------------------------------------- | --------------------------------------------------------------- |
| Turborepo Remote Cache tự host cho GitHub | Runner của GitHub không gọi được server trong LAN (ci-cache.md) |
| Bỏ `check` trên tag                       | Mất lưới an toàn cuối trước prod                                |

## Nguồn

Số đo từ run tag v0.28.1 (GitHub Actions run 53105755590) và `gh cache list`.
