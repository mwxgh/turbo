---
title: '0036: Menu các khu trong web dùng chung SectionNav (sidebar)'
status: draft
decision: accepted
date: 2026-12-04
---

# 0036: Menu các khu trong web dùng chung SectionNav (sidebar)

## Bối cảnh

Ba khu trong `apps/web` có menu riêng, mỗi khu tự viết một kiểu:

- Studio: sidebar shadcn (`Sidebar`, thu gọn còn icon, sheet trên điện thoại).
- Lingo: hàng tab ngang dưới header của app → hai thanh ngang chồng nhau, người dùng thấy khó nhìn.
- Lingo Teach (`/teach`): sidebar tự dựng bằng grid + `Link`, khác style Studio.

Ba cách → giao diện lệch nhau, mỗi lần sửa phải sửa ba chỗ.

## Quyết định

Menu của một khu có nhiều mục **PHẢI** dùng `SectionNav` (`apps/web/components/section-nav.tsx`):

- Bố cục (theo ảnh mẫu người dùng đưa, kiểu shadcn sidebar-07): sidebar cao hết màn hình, trên cùng là ô ứng dụng hiện tại (icon, tên, mô tả; mở ra danh sách ứng dụng và "Tất cả ứng dụng"), giữa là các nhóm mục, dưới cùng là tài khoản (avatar chữ cái, tên, email; mở ra "Tất cả ứng dụng", "Đăng xuất"). Bên phải là thanh trên mỏng: nút thu gọn menu, vị trí (ứng dụng › mục), đổi giao diện sáng / tối. Header chung của app (`AppHeader`) không hiện ở các khu này (`sections: true` trong `lib/apps.ts`).
- Mỗi khu có một client component `_components/<khu>-nav.tsx` khai báo `SectionGroup[]` (nhóm → `href`, `label`, icon `pulsoicon-react`) và bọc `children`; `layout.tsx` của khu lấy người dùng bằng `currentUser()` (`lib/current-user.ts`, một lần gọi api mỗi request) rồi render component đó.
- Link được đánh dấu = link có `href` dài nhất mà đường dẫn hiện tại bằng hoặc nằm dưới; link đầu tiên (Tổng quan) chỉ đánh dấu khi ở đúng trang của nó.
- **KHÔNG ĐƯỢC** tự dựng thanh tab, sidebar hay style menu riêng cho một khu. Cần thêm tính năng menu thì sửa `SectionNav`.

## Hệ quả

| Loại     | Nội dung                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Được     | Studio, Lingo, Lingo Teach giống nhau; khu mới chỉ cần khai báo nhóm link.                                                                                          |
| Đánh đổi | Mọi khu cùng một bố cục sidebar; khu muốn bố cục khác phải đổi `SectionNav` (ảnh hưởng mọi khu) hoặc viết ADR mới.                                                  |
| Áp dụng  | `components/section-nav.tsx`, `studio/_components/studio-nav.tsx`, `lingo/_components/lingo-nav.tsx`, `teach/_components/teach-nav.tsx`; quy tắc trong `AGENTS.md`. |

## Phương án đã cân nhắc

| Phương án                                  | Lý do không chọn                                                  |
| ------------------------------------------ | ----------------------------------------------------------------- |
| Hàng tab ngang cho mọi khu (kiểu Lingo cũ) | Hai thanh ngang chồng nhau dưới header, người dùng thấy khó nhìn. |
| Giữ menu riêng từng khu                    | Đã lệch UI giữa ba khu.                                           |

## Nguồn

Yêu cầu người dùng ngày 2026-12-04 (đổi menu Lingo theo Studio, đồng bộ Lingo Teach). Sidebar Studio: commit `04f7fcf`. Khu ra đề có sidebar: [0019](0019-lingo-tach-khu-ra-de-va-phong-thi.md).
