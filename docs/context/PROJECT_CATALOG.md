# Danh mục dự án & Quản lý thành viên (RBAC)

| Mục | Quy ước |
|---|---|
| Route | `/projects` (được bảo vệ bởi `RequireAuth`; chưa đăng nhập tự chuyển về `/login`) |
| Dữ liệu | Đồng bộ trực tiếp với `/api/v1/projects`, `/api/v1/projects/join` và `/api/v1/workspaces/current` qua TanStack Query |
| Bộ lọc | Tìm kiếm, trạng thái (`Tất cả` ẩn archived; `Tạm dừng` hiện archived), học kỳ, chế độ lưới/danh sách, lọc Yêu thích / Kho lưu trữ từ Sidebar |
| Tham gia & RBAC | Nút **Tham gia bằng mã mời** (`INV-...`); Dialog **Thành viên & Mã mời** hiển thị mã mời, tạo lại mã (Admin/Owner), đổi vai trò `owner/admin/member` (Owner) và xóa thành viên |

## Map mã nguồn

| File | Trách nhiệm |
|---|---|
| `src/app/workspace-provider.tsx`, `workspace-context.ts` | TanStack Query store cho danh mục dự án & workspace |
| `src/pages/projects-page.tsx` | Trang danh mục, tìm kiếm/lọc, tạo/sửa/xóa, tham gia bằng mã mời |
| `src/components/projects/{project-card,catalog-metrics,project-dialogs,join-project-dialog,members-dialog}.tsx` | Card dự án, 4 chỉ số thống kê, RHF+Zod CRUD, mã mời & RBAC |
