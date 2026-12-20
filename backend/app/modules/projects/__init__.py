"""
Tác dụng của file: Khởi tạo phân hệ `projects` quản lý Không gian làm việc (Workspace), Danh mục dự án và Thành viên nhóm.
"""

from app.modules.projects.router import router
from app.modules.projects.service import ProjectService, get_project_service

__all__ = ["router", "ProjectService", "get_project_service"]
