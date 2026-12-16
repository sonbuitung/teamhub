"""
Tác dụng của file: Đánh dấu thư mục `app.modules` là nơi tập hợp 6 phân hệ nghiệp vụ độc lập (Domain Modules) của Backend TeamHub.
Bao gồm:
1. `auth_users`: Quản lý người dùng, đăng ký/đăng nhập (Email & Google), hồ sơ song ngữ (VI/EN) và hộp thư thông báo.
2. `projects`: Quản lý Workspace, danh mục dự án (CRUD, lọc, tìm kiếm), mã mời thành viên và phân quyền vai trò.
3. `tasks`: Quản lý bảng công việc Kanban, chế độ Danh sách, kéo thả chuyển cột/thứ tự và bình luận công việc.
4. `chat`: Quản lý kênh trao đổi nhóm, tin nhắn trực tiếp (DM), trạng thái đang soạn tin, đã đọc và WebSocket realtime.
5. `calendar_meetings`: Quản lý lịch họp, phát sự kiện Publish/Subscribe, phản hồi tham dự (RSVP), xuất file .ics và lịch chung.
6. `analytics`: Tổng quan dự án và thống kê tiến độ công việc, công việc quá hạn và mức độ tham gia của từng thành viên.
"""

__all__ = [
    "auth_users",
    "projects",
    "tasks",
    "chat",
    "calendar_meetings",
    "analytics",
]
