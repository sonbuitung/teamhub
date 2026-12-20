"""
Tác dụng của file: Khởi tạo phân hệ `tasks` phụ trách quản lý bảng công việc Kanban, chế độ Danh sách, kéo thả và bình luận.
"""

from app.modules.tasks.router import router
from app.modules.tasks.service import TaskService, get_task_service

__all__ = ["router", "TaskService", "get_task_service"]
