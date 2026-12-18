"""
Tác dụng của file: Khởi tạo package `app.core` chứa các thành phần nền tảng của Backend.
Bao gồm cấu hình hệ thống (config), bảo mật & phân quyền (security), xử lý ngoại lệ (exceptions) và tầng tương thích framework.
"""

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    AuthenticationError,
    ConflictError,
    NotFoundError,
    PermissionDeniedError,
    TeamHubError,
    ValidationError,
)
from app.core.security import (
    Role,
    create_access_token,
    decode_access_token,
    ensure_minimum_role,
    hash_password,
    verify_password,
)

__all__ = [
    "Settings",
    "get_settings",
    "TeamHubError",
    "NotFoundError",
    "ValidationError",
    "AuthenticationError",
    "PermissionDeniedError",
    "ConflictError",
    "Role",
    "hash_password",
    "verify_password",
    "create_access_token",
    "decode_access_token",
    "ensure_minimum_role",
]
