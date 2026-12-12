---
title: '0042: Mọi trang dùng chung phần phải của thanh trên (HeaderEnd)'
status: draft
decision: accepted
date: 2026-12-12
---

# 0042: Mọi trang dùng chung phần phải của thanh trên (HeaderEnd)

## Bối cảnh

Trước đây header chung (`AppHeader`) được căn giữa (`max-w-5xl`), còn thanh trên của các khu có SectionNav (ADR 0036) thì trải hết chiều ngang. Khi người dùng đi từ `/` vào một app, nút thông báo và nút đổi giao diện nhảy từ giữa ra sát mép phải. Tài khoản lúc đó nằm ở chân sidebar, còn ở các trang khác thì nằm trên header. Người dùng muốn danh sách app nằm trên thanh trên, và giao diện không bị nhảy khi chuyển app.

## Quyết định

Thay đổi một phần của ADR 0036 (vị trí của tài khoản):

- `AppHeader` **PHẢI** trải hết chiều ngang, cao 14 (`h-14`), giống thanh trên của SectionNav.
- Cả hai thanh **PHẢI** kết thúc bằng cùng một component `HeaderEnd` (`components/app-nav.tsx`), gồm theo thứ tự: các app (`launcherApps`), thông báo, đổi giao diện, avatar (menu tài khoản: Quản trị, Cài đặt tài khoản, Đăng xuất).
- Sidebar của SectionNav **KHÔNG ĐƯỢC** có thêm khối tài khoản ở chân nữa.
- Admin không nằm trong danh sách app. Admin mở từ menu avatar (`accountMenu: true` trong `lib/apps.ts`).

## Hệ quả

| Loại     | Nội dung                                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| Được     | Phần phải của thanh trên đứng yên ở mọi trang. Đổi app ngay từ thanh trên.                                         |
| Đánh đổi | Từ `lg` trở xuống, các app trên thanh trên chỉ còn icon (tên vẫn có cho trình đọc màn hình và hiện trong `title`). |
| Áp dụng  | `components/app-nav.tsx`, `components/app-header.tsx`, `components/section-nav.tsx`, `components/user-menu.tsx`    |

## Phương án đã cân nhắc

| Phương án                                     | Lý do không chọn                                     |
| --------------------------------------------- | ---------------------------------------------------- |
| Giữ header căn giữa, chỉ thêm app vào header  | Nút phải vẫn nhảy khi vào khu có SectionNav          |
| Giữ tài khoản ở cả chân sidebar và thanh trên | Hai menu tài khoản giống nhau trên cùng một màn hình |

## Nguồn

Yêu cầu của người dùng (2026-12-12), nhánh `feature/tech-news`.
