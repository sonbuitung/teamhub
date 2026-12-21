# Danh mục dự án & Quản lý thành viên (RBAC)

| Mục | Quy ước |
|---|---|
| Route | `/projects` (được bảo vệ bởi `RequireAuth`; chưa đăng nhập tự chuyển về `/login`) |
| Dữ liệu | Đồng bộ trực tiếp với `/api/v1/projects`, `/api/v1/projects/join` và `/api/v1/workspaces/current` qua TanStack Query (bắt buộc JWT; chỉ trả các dự án user là thành viên kèm `currentUserRole`, tự xóa cache khi đổi tài khoản) |
| Bộ lọc | Tìm kiếm, trạng thái (`Tất cả` ẩn archived; `Tạm dừng` hiện archived), học kỳ, chế độ lưới/danh sách, lọc Yêu thích / Kho lưu trữ từ Sidebar |
| Tham gia & RBAC | Tài khoản mới thấy 0 dự án cho đến khi tạo mới (`Owner`) hoặc nhập mã mời (`INV-...`, vào vai `Member`). Toàn bộ API dự án/Kanban/Chat/WebSocket/Lịch/Tổng quan đều bắt buộc JWT & tư cách thành viên. UI ẩn nút theo vai trò: chỉ `Owner` được xóa dự án & phân quyền thành viên; `Admin`/`Owner` được sửa dự án, thêm/sửa/xóa cột Kanban, tạo lại mã mời & xóa thành viên thường; chỉ người tạo họp hoặc `Admin`/`Owner` được sửa/hủy cuộc họp |

## Map mã nguồn

| File | Trách nhiệm |
|---|---|
| `src/app/workspace-provider.tsx`, `workspace-context.ts` | TanStack Query store cho danh mục dự án & workspace |
| `src/pages/projects-page.tsx` | Trang danh mục, tìm kiếm/lọc, tạo/sửa/xóa, tham gia bằng mã mời |
| `src/components/projects/{project-card,catalog-metrics,project-dialogs,join-project-dialog,members-dialog}.tsx` | Card dự án, 4 chỉ số thống kê, RHF+Zod CRUD, mã mời & RBAC |
