"""
Tác dụng của file: Khởi tạo phân hệ `auth_users` phụ trách xác thực người dùng, quản lý tài khoản và thông báo cá nhân.
"""

from app.modules.auth_users.router import get_current_user, router
from app.modules.auth_users.service import AuthUserService, get_auth_user_service

__all__ = ["router", "get_current_user", "AuthUserService", "get_auth_user_service"]
