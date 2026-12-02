---
title: '0034: Renovate tự merge bản nâng không phải major khi CI xanh'
status: reviewed
decision: superseded by 0035
date: 2026-12-02
---

# 0034: Renovate tự merge bản nâng không phải major khi CI xanh

> Thay bởi [0035](0035-renovate-tu-merge-ca-major.md): major cũng tự merge, trừ Node, Docker image và Expo.

## Bối cảnh

Renovate mở nhiều PR `deps/*` vào `develop` mỗi tuần (35 PR mở cùng lúc ngày 2026-12-02). Merge tay lần lượt làm các PR còn lại conflict ở `pnpm-lock.yaml`, phải chờ Renovate rebase rồi merge tiếp. Trước 2026-12-02, `develop` trên GitHub không có ruleset nào: không có check bắt buộc trước khi merge.

## Quyết định

Renovate tự merge PR minor / patch / digest / pin và lock file maintenance khi **mọi** check của PR xanh (`automerge: true`, `automergeType: 'pr'`, `automergeStrategy: 'merge-commit'`).

- `develop` **PHẢI** có ruleset GitHub _Required checks (develop)_: check `gitflow` và `check` bắt buộc trước khi merge.
- Renovate **PHẢI** tự merge (`platformAutomerge: false`): Renovate kiểm tra mọi check của PR, kể cả check không bắt buộc trong ruleset.
- Bản major và nhóm `expo` **KHÔNG ĐƯỢC** tự merge: vẫn chờ duyệt trong Dependency Dashboard và merge tay.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Không phải merge tay PR nâng nhỏ; Renovate merge từng PR rồi rebase PR kế tiếp, lockfile không bị merge chồng                                                    |
| Đánh đổi | PR tự merge không có người review; CI không chạy Playwright (`apps/e2e`), lỗi chỉ thấy trên trình duyệt có thể lọt vào `develop`                                 |
| Áp dụng  | `renovate.json5` (`automerge*`, `platformAutomerge`, packageRules major / expo); kiểm tra bằng `pnpm renovate:check`; ruleset GitHub _Required checks (develop)_ |

## Phương án đã cân nhắc

| Phương án                                   | Lý do không chọn                                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| Auto-merge của GitHub (`platformAutomerge`) | Chỉ đợi check bắt buộc trong ruleset; Renovate tự merge thì đợi mọi check của PR |
| Tự merge cả major                           | Major hay đổi API (ts-fsrs 6, jsdom 31 fail CI) hoặc ảnh hưởng deploy (Node 26)  |
| Giữ merge tay                               | Tốn công, PR conflict dây chuyền ở `pnpm-lock.yaml`                              |

## Nguồn

- `renovate.json5`
- https://docs.renovatebot.com/key-concepts/automerge/
