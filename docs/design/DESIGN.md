---
name: Obsidian Amber
colors:
  surface: '#0f131c'
  surface-dim: '#0f131c'
  surface-bright: '#353942'
  surface-container-lowest: '#0a0e16'
  surface-container-low: '#181c24'
  surface-container: '#1c2028'
  surface-container-high: '#262a33'
  surface-container-highest: '#31353e'
  on-surface: '#dfe2ee'
  on-surface-variant: '#d8c3ad'
  inverse-surface: '#dfe2ee'
  inverse-on-surface: '#2c3039'
  outline: '#a08e7a'
  outline-variant: '#534434'
  surface-tint: '#ffb95f'
  primary: '#ffc174'
  on-primary: '#472a00'
  primary-container: '#f59e0b'
  on-primary-container: '#613b00'
  inverse-primary: '#855300'
  secondary: '#ffcb89'
  on-secondary: '#462b00'
  secondary-container: '#fda600'
  on-secondary-container: '#674100'
  tertiary: '#8fd5ff'
  on-tertiary: '#00344a'
  tertiary-container: '#1abdff'
  on-tertiary-container: '#004966'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#ffddb8'
  primary-fixed-dim: '#ffb95f'
  on-primary-fixed: '#2a1700'
  on-primary-fixed-variant: '#653e00'
  secondary-fixed: '#ffddb5'
  secondary-fixed-dim: '#ffb956'
  on-secondary-fixed: '#2a1800'
  on-secondary-fixed-variant: '#643f00'
  tertiary-fixed: '#c5e7ff'
  tertiary-fixed-dim: '#7fd0ff'
  on-tertiary-fixed: '#001e2d'
  on-tertiary-fixed-variant: '#004c6a'
  background: '#0f131c'
  on-background: '#dfe2ee'
  surface-variant: '#31353e'
typography:
  headline-xl:
    fontFamily: Geist
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 48px
    letterSpacing: -0.03em
  headline-xl-mobile:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Geist
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.025em
  headline-lg-mobile:
    fontFamily: Geist
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.02em
  headline-sm:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-md:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: -0.005em
  body-sm:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-mobile: 0.75rem
  margin: 1.5rem
  margin-mobile: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1.25rem
  space-xl: 2rem
---

## Quy ước triển khai

Frontmatter ở trên là nguồn chuẩn cho component và trang design system. App shell có bộ semantic token `shell.*` theo HTML Stitch để tái hiện chính xác thiết kế đã chọn; không thay đổi token chuẩn.

| Nhóm | Chakra | Sử dụng |
|---|---|---|
| colors | tokens.colors | Giữ nguyên tên và giá trị frontmatter |
| typography | textStyles | Geist cho body/heading; JetBrains Mono cho metadata |
| spacing / rounded | tokens.spacing / tokens.radii | Giữ nguyên scale, kể cả radius sm = 2px |
| background / on-surface | bg.canvas / fg.default | Nền và chữ chính |
| surface-container-low | bg.panel | Sidebar, header, card mặc định |
| surface-container / high / highest | bg.card / overlay / hover | Tầng nội dung, overlay, hover |
| on-surface-variant / outline | fg.muted / fg.subtle | Chữ phụ và metadata |
| outline-variant / outline | border.subtle / border.default | Viền cấu trúc và điều khiển |
| primary / primary-container / on-primary | accent.fg / solid / contrast | Focus, nút chính, chữ trên nút |
| error / tertiary | status.error / status.info | Lỗi và thông tin |

## Component và layout

- Theme nằm trong frontend/src/theme; design-tokens.ts phản ánh frontmatter. Sửa token phải cập nhật cả hai, chạy theme:typegen và test.
- Button: solid, outline, ghost; Input: thường, focus, invalid, disabled; Badge: subtle, outline.
- Card, Menu, Drawer, Tooltip dùng slot recipes; không tạo wrapper thay thế toàn bộ Chakra.
- Heading tối đa weight 600; font được bundle, có Vietnamese subset.
- Tài liệu HTML đặt cố định `class="dark"`; `system.ts` định nghĩa đầy đủ semantic token tối (`bg`, `fg`, `border`, `gray.subtle`, `focusRing`) và recipe cho `button`/`input`/`textarea`/`breadcrumb` để tránh nền trắng mặc định khi focus/expanded và chữ đen khi hover breadcrumb.
- Toàn bộ modal dùng hệ phân cấp 3 vùng từ `components/ui/app-modal.tsx` (Header – Body – Footer) kèm bộ chọn ngày/giờ tùy biến Obsidian Amber trong [input](./INPUTS.md).
- Sidebar desktop/tablet chuyển chiều rộng, margin nội dung và vị trí nút cùng easing `cubic-bezier(0.22, 1, 0.36, 1)` trong 280ms; reduced motion tắt transition.
- Desktop từ 1200px: sidebar 288px. Tablet từ 768px: rail 72px. Mobile: drawer (nút mở nổi góc trái trên). Không dùng thanh header trên cùng để tối đa chiều cao mọi màn hình (`100dvh`).
- Nội dung trang mẫu tối đa 1440px; Kanban/chat có thể dùng toàn chiều rộng vùng nội dung sau này.
- Màu chỉ định qua semantic token trong component; không khẳng định đạt chuẩn tương phản khi chưa đo.
- Trang /dev/design-system chỉ có trong development, không được bundle vào production.

## App shell theo Stitch

Nguồn: [TeamHub Collaboration Platform](https://stitch.withgoogle.com/projects/18396908527441934098). Danh mục, Chat/Kanban/Lịch đã dựng; Tổng quan còn là placeholder. Hành vi và nguồn từng screen xem [danh mục](../context/PROJECT_CATALOG.md) và [workspace](../context/WORKSPACE_SCREENS.md).

| Biến thể | Screen ID | Chi tiết |
|---|---|---|
| Danh mục | a5ad9342def64eba998601a26b4fa055 | Inter; panel #111724; card #151c2c; border #272e3d; bo 12px |
| Kanban, Lịch, Tổng quan | e9de6b3b43d1426681c279b89cd314cd | Inter; panel #111827; card #18202f; border #262d3d; bo 8px; header #111827/90 |
| Chat | f088b1003f604e829c29d39d4b85c21d | Geist trong canvas; panel #0f1623; header bo 12px, nền #0b0f17/90; sidebar dùng kích thước chung bên dưới |

- Nền shell #0b0f17; chữ #f3f4f6 / #9ca3af; active amber #f59e0b.
- Logo Team/Hub dựng bằng text như HTML nguồn; icon Material Symbols Outlined, avatar và font bundle local. Heading mẫu dùng Plus Jakarta Sans.
- Sidebar của mọi tab dự án dùng Inter 13px, hàng điều hướng cao 44px, ô chọn dự án cao 48px, bo 8px; không đổi font/padding/kích thước theo route. Mọi tab active nền amber; hover giữ màu active; focus bàn phím outline amber 2px, offset 3px.
- Nút mở/thu sidebar là hình tròn 32px luôn hiện ở trung điểm cạnh phải, tâm nằm trên ranh giới với nội dung. Mũi tên trái khi mở 288px, phải khi thu thành rail 72px; hỗ trợ Tab/Enter/Space và `aria-expanded`. Mặc định desktop mở, tablet thu gọn; lựa chọn giữ khi đổi mục/project, reset khi reload. Mobile giữ drawer, nút tròn ẩn.
- Badge số project/task ở sidebar lấy từ store phiên; nhóm kênh/yêu thích ngoài đã bỏ. Kênh và metadata trong canvas là mẫu theo [Chat/Kanban](../context/WORKSPACE_SCREENS.md). Palette danh mục ghi đè CSS variable semantic `--chakra-colors-shell-*`, kể cả portal dialog.
- Ô chọn dự án trên sidebar chỉ hiển thị sau khi đã chọn một dự án cụ thể (ẩn ở `/projects`). Cuối sidebar chia 2 nhóm: nhóm nút dự án (đã bỏ nút `?`) và phía dưới là nhóm cài đặt người dùng gồm Thông báo (icon chuông) và Tài khoản (menu hồ sơ, switch chuyển ngôn ngữ Anh–Việt, đăng xuất; kèm link design system khi development).
- Link về danh mục nằm ở logo TeamHub và menu chọn dự án.
