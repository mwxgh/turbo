---
title: '0034: Renovate tự merge bản nâng không phải major khi CI xanh'
status: reviewed
decision: accepted
date: 2026-12-02
---

# 0034: Renovate tự merge bản nâng không phải major khi CI xanh

## Bối cảnh

Renovate mở nhiều PR `deps/*` vào `develop` mỗi tuần (35 PR mở cùng lúc ngày 2026-12-02). Merge tay lần lượt làm các PR còn lại conflict ở `pnpm-lock.yaml`, phải chờ Renovate rebase rồi merge tiếp. `develop` trên GitHub chưa có required status checks, nên auto-merge của GitHub có thể merge trước khi CI chạy xong.

## Quyết định

Renovate tự merge PR minor / patch / digest / pin và lock file maintenance khi **mọi** check của PR xanh (`automerge: true`, `automergeType: 'pr'`, `automergeStrategy: 'merge-commit'`).

- Renovate **PHẢI** tự merge (`platformAutomerge: false`), **KHÔNG ĐƯỢC** dùng auto-merge của GitHub chừng nào `develop` chưa có required checks.
- Bản major và nhóm `expo` **KHÔNG ĐƯỢC** tự merge: vẫn chờ duyệt trong Dependency Dashboard và merge tay.

## Hệ quả

| Loại     | Nội dung                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Không phải merge tay PR nâng nhỏ; Renovate merge từng PR rồi rebase PR kế tiếp, lockfile không bị merge chồng                    |
| Đánh đổi | PR tự merge không có người review; CI không chạy Playwright (`apps/e2e`), lỗi chỉ thấy trên trình duyệt có thể lọt vào `develop` |
| Áp dụng  | `renovate.json5` (`automerge*`, `platformAutomerge`, packageRules major / expo); kiểm tra bằng `pnpm renovate:check`             |

## Phương án đã cân nhắc

| Phương án                                   | Lý do không chọn                                                                |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| Auto-merge của GitHub (`platformAutomerge`) | `develop` chưa có required checks: GitHub có thể merge khi CI chưa xong         |
| Tự merge cả major                           | Major hay đổi API (ts-fsrs 6, jsdom 31 fail CI) hoặc ảnh hưởng deploy (Node 26) |
| Giữ merge tay                               | Tốn công, PR conflict dây chuyền ở `pnpm-lock.yaml`                             |

## Nguồn

- `renovate.json5`
- https://docs.renovatebot.com/key-concepts/automerge/
