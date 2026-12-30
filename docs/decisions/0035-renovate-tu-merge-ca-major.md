---
title: '0035: Renovate tự merge cả bản major khi CI xanh, trừ Node, Docker image và Expo'
status: reviewed
decision: accepted
date: 2026-12-02
---

# 0035: Renovate tự merge cả bản major khi CI xanh, trừ Node, Docker image và Expo

Thay [0034](0034-renovate-tu-merge-ban-khong-phai-major.md). Bổ sung ngoại lệ Prisma major: [0043](0043-prisma-major-duyet-tay.md).

## Bối cảnh

[0034](0034-renovate-tu-merge-ban-khong-phai-major.md) chỉ cho Renovate tự merge bản không phải major. Bản major vẫn chờ duyệt ở Dependency Dashboard rồi merge tay. Chủ repo muốn mỗi bên làm đúng việc của mình: Renovate nâng version, CI kiểm tra đủ (`gitflow` + `check`: format, build, lint, type-check, test, migration), CI xanh thì merge luôn, không cần người hay Claude review.

Có những thứ `check` không chạy tới:

- Node trong image deploy (`deploy/*.Dockerfile`): `check` chạy Node của runner, không chạy image deploy.
- Image Docker của deploy và CI.
- `pnpm` / `turbo` cài trong image deploy (`npm install -g` trong `deploy/*.Dockerfile`).
- App native của Expo: CI không build.

Ngày 2026-12-02, CI đã chặn đúng các major hỏng API: ts-fsrs 6 lỗi type, jsdom 31 lỗi test, pnpm 12 lỗi install.

## Quyết định

Renovate tự merge **mọi** bản nâng khi mọi check của PR xanh, kể cả major (`automerge: true`, `automergeType: 'pr'`, `automergeStrategy: 'merge-commit'`, `platformAutomerge: false`).

- PR major fail CI **PHẢI** nằm lại chờ người sửa. Renovate không merge PR đỏ.
- Major của Node (`matchDepNames: ['node']`), major của image Docker (`matchDatasources: ['docker']`), major của `pnpm` / `turbo` (cài bằng `npm install -g` trong `deploy/*.Dockerfile`) và nhóm `expo` **KHÔNG ĐƯỢC** tự merge. Các PR này vẫn chờ duyệt ở Dependency Dashboard rồi merge tay.
- `develop` **PHẢI** có ruleset GitHub _Required checks (develop)_: `gitflow` và `check` phải xanh trước khi merge.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Không ai phải review hay merge PR nâng version. Người chỉ xử lý PR đỏ và các ngoại lệ (Node, Docker, pnpm / turbo, Expo).                                                                     |
| Đánh đổi | Major đổi hành vi mà test không phủ sẽ lọt vào `develop`. CI không chạy Playwright (`apps/e2e`). Lỗi chỉ lộ ra trên trình duyệt hoặc khi deploy `dev`.                                        |
| Áp dụng  | `renovate.json5` (`automerge*`, `platformAutomerge`, packageRules major / node / docker / pnpm-turbo / expo); kiểm tra bằng `pnpm renovate:check`; ruleset GitHub _Required checks (develop)_ |

## Phương án đã cân nhắc

| Phương án                                   | Lý do không chọn                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| Giữ 0034 (major duyệt tay)                  | Người vẫn phải review từng major, trái mục tiêu bớt công                              |
| Tự merge cả Node / Docker / Expo            | `check` không chạy image deploy và app native: CI xanh chưa nói được là chạy được     |
| Auto-merge của GitHub (`platformAutomerge`) | Chỉ đợi các check bắt buộc trong ruleset. Renovate tự merge thì đợi mọi check của PR. |

## Nguồn

- `renovate.json5`
- PR #142 (0034), các PR #109, #110, #111 fail CI ngày 2026-12-02
- https://docs.renovatebot.com/key-concepts/automerge/
