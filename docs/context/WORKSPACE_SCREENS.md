# Các màn hình Workspace (Kanban, Danh sách, Chat, Lịch, Tổng quan)

Tất cả các màn hình workspace kết nối trực tiếp Backend FastAPI (`/api/v1`) qua TanStack Query và đồng bộ thời gian thực qua WebSocket (`/api/v1/ws/projects/{projectId}/chat`).

| Màn hình | Route | Tính năng đã triển khai |
|---|---|---|
| Kanban Board | `/projects/:projectId/board` | Kéo-thả mượt `@dnd-kit` + `DragOverlay` cho cả thẻ công việc lẫn đổi chỗ cột (giữ header cột, đồng bộ `PATCH /columns/reorder`), lọc từ khóa/ưu tiên/việc của tôi, tạo/sửa/xóa/bình luận công việc, **Subtasks/Checklist** kèm thanh tiến độ ngay trên thẻ và trong modal chi tiết, **tệp đính kèm thật** (`backend/uploads/`, xem trước ảnh/tải xuống ≤ 10MB), **Lịch sử hoạt động (Activity Log)** dạng timeline theo tab, **giới hạn WIP (cảnh báo mềm)** cho từng cột, header cột tô màu tự do (spectrum 2D + hue + hex + preset), thanh tiến độ theo dữ liệu thật |
| Danh sách công việc | `/projects/:projectId/board?view=list` | Nhóm theo cột, thu/mở nhóm bằng click/Enter/Space, checkbox hoàn thành thật (`PATCH /tasks/{id}`), đồng bộ từ khóa/lọc khi chuyển Bảng ↔ Danh sách |
| Trò chuyện (Chat) | `/projects/:projectId/chat?channel=...` | Kênh nhóm + tạo kênh mới, tin nhắn trực tiếp (DM) riêng tư, giao diện bong bóng 2 bên (người khác bên trái, tin mình bên phải), thanh soạn thảo WYSIWYG (Bold `Ctrl+B`, Italic `Ctrl+I`, Code `Ctrl+E` không chèn ký tự markdown thô), bảng chọn biểu tượng cảm xúc 4 danh mục (`EmojiPicker`), trả lời (quoted reply), sửa inline, thu hồi tin nhắn, đếm tin chưa đọc, trạng thái đang gõ (typing) & trực tuyến (presence) qua WebSocket |
| Lịch & Cuộc họp | `/projects/:projectId/calendar` | Lịch biểu chung hiển thị cả Cuộc họp & Hạn công việc theo Ngày/Tuần/Tháng, lọc chỉ việc của tôi, kéo-thả dời deadline công việc trực tiếp trên lịch, tạo/sửa/hủy cuộc họp kèm link Google Meet, RSVP, tải tệp `.ics`, phát nhắc lịch Pub/Sub chống trùng lặp |
| Tổng quan & Thống kê | `/projects/:projectId/overview` | 4 KPI cards, biểu đồ donut SVG + phân bổ cột trạng thái, danh sách quá hạn theo ngày tham chiếu, bảng đóng góp từng thành viên, sao chép mã mời & quản lý thành viên |

## Map mã nguồn

| File | Trách nhiệm |
|---|---|
| `src/pages/kanban-page.tsx`, `components/workspace/{task-dialog,task-detail-dialog,column-dialog}.tsx` | Kanban DnD, Task List, CRUD task, bình luận và cột tùy chỉnh |
| `src/pages/chat-page.tsx`, `components/workspace/{chat-composer,chat-rich-text,emoji-picker,channel-dialog}.tsx` | Chat 2 bên, soạn thảo WYSIWYG + render an toàn, bảng emoji, kênh nhóm/DM, reply/sửa/thu hồi, typing & WebSocket |
| `src/pages/calendar-page.tsx`, `components/workspace/{meeting-dialog,meeting-detail-dialog}.tsx` | Lịch Ngày/Tuần/Tháng, kéo-thả deadline, cuộc họp, RSVP & `.ics` |
| `src/pages/project-page.tsx` | Dashboard tổng quan tiến độ & đóng góp thành viên |
