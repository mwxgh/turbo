---
title: '0037: Trang tổng quan của mỗi khu là dashboard dựng từ bộ khối chung'
status: draft
decision: accepted
date: 2026-12-04
---

# 0037: Trang tổng quan của mỗi khu là dashboard dựng từ bộ khối chung

## Bối cảnh

Trang đầu của ba khu trong `apps/web` mỗi trang một kiểu:

- Studio (`/studio`): khu vườn, bài học dở, lộ trình, rồi lưới các nhóm chủ đề. Trang gọi 4 api.
- Lingo (`/lingo`): chỉ để chọn kỳ thi. Dashboard của kỳ thi lại nằm ở trang Luyện tập (`/lingo/[exam]`).
- Lingo Teach (`/teach`): 4 thẻ số, mỗi thẻ là một request danh sách một dòng (5 request), card tự viết.

Cả ba tự viết `Stat` card riêng. Người dùng muốn mọi trang tổng quan đều là dashboard, và muốn api có endpoint tổng hợp.

## Quyết định

Trang Tổng quan (link đầu tiên của `SectionNav`, ADR 0036) của mỗi khu **PHẢI** là dashboard:

- Dựng từ `apps/web/components/dashboard.tsx` theo thứ tự: `DashboardHeader` → `StatGrid` có 4 `StatCard` (số chính) → `DashboardGrid` gồm các `Panel` (`ActivityChart`, `ProgressRow`, `EmptyState`). **KHÔNG ĐƯỢC** tự viết thẻ số hay card riêng cho trang tổng quan. Cần khối mới thì thêm vào `dashboard.tsx`.
- Mỗi khu có **một** endpoint tổng hợp `GET …/dashboard` trả mọi số liệu của trang, được prefetch trong `page.tsx`: `GET /studio/dashboard` (thay `/studio/overview`), `GET /lingo/dashboard/:exam`, `GET /lingo/admin/dashboard/:exam`.
- Biểu đồ hoạt động dùng `dailyCounts` / `ACTIVITY_DAYS` (14 ngày, giờ Việt Nam) của `@repo/utils`.
- Lingo: dashboard chuyển về `/lingo` (kỳ thi theo `?exam=`, mặc định TOEIC). `/lingo/[exam]` chỉ còn luyện nhanh và lối vào thư viện đề. (Trang đầu `/lingo` đổi ở [0044](0044-lingo-chon-ngon-ngu-roi-khoa-hoc.md).)

## Hệ quả

| Loại     | Nội dung                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Ba trang tổng quan cùng bố cục, cùng component. Mỗi trang chỉ gọi 1 endpoint (Studio thêm `garden` cho khu vườn).                                                                                       |
| Đánh đổi | Endpoint dashboard Lingo gọi cả lộ trình và giáo trình nên nặng hơn endpoint cũ. Studio bỏ lưới nhóm chủ đề khỏi trang đầu; các nhóm vẫn có trong sidebar.                                              |
| Áp dụng  | `apps/web/components/dashboard.tsx`, `dailyCounts` trong `packages/utils/src/format/date.ts`, `LearnService.dashboard`, `DashboardService` (lingo), `AdminService.dashboard`; quy tắc trong `AGENTS.md` |

## Phương án đã cân nhắc

| Phương án                                                 | Lý do không chọn                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Ghép các endpoint đang có ở web, không sửa api            | Người dùng chọn thêm endpoint tổng hợp (ít request hơn, có thêm số liệu theo ngày). |
| Giữ `/lingo` là trang chọn kỳ thi, đặt dashboard bên dưới | Người dùng chọn chuyển hẳn dashboard về `/lingo`.                                   |
| Thư viện biểu đồ (Recharts…)                              | Chỉ cần cột theo ngày: dựng bằng thẻ HTML + Tailwind, không thêm dependency.        |

## Nguồn

Yêu cầu và lựa chọn của người dùng ngày 2026-12-04. Menu chung: [0036](0036-menu-cac-khu-dung-chung-section-nav.md).
