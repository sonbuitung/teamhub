"""
Tác dụng của file: Định nghĩa hệ thống ngoại lệ (Exceptions) chuẩn hóa cho toàn bộ các module nghiệp vụ Backend.
Giúp tách biệt lỗi nghiệp vụ (400, 401, 403, 404, 409) khỏi tầng giao thức HTTP và tự động chuyển đổi sang JSON response trong FastAPI.
"""

from __future__ import annotations

from typing import Any


class TeamHubError(Exception):
    """Ngoại lệ cơ sở cho mọi lỗi nghiệp vụ trong hệ thống TeamHub."""

    status_code: int = 400
    error_code: str = "TEAMHUB_ERROR"

    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "error": self.error_code,
            "message": self.message,
        }
        if self.details:
            payload["details"] = self.details
        return payload


class ValidationError(TeamHubError):
    """Lỗi dữ liệu đầu vào không hợp lệ (HTTP 422)."""

    status_code = 422
    error_code = "VALIDATION_ERROR"


class AuthenticationError(TeamHubError):
    """Lỗi chưa xác thực hoặc thông tin đăng nhập/token không hợp lệ (HTTP 401)."""

    status_code = 401
    error_code = "AUTHENTICATION_ERROR"


class PermissionDeniedError(TeamHubError):
    """Lỗi người dùng không đủ quyền hạn thực hiện thao tác (HTTP 403)."""

    status_code = 403
    error_code = "PERMISSION_DENIED"


class NotFoundError(TeamHubError):
    """Lỗi không tìm thấy tài nguyên yêu cầu như dự án, task, kênh chat hoặc cuộc họp (HTTP 404)."""

    status_code = 404
    error_code = "NOT_FOUND"


class ConflictError(TeamHubError):
    """Lỗi xung đột dữ liệu như trùng email đăng ký, trùng mã dự án hoặc trùng thành viên (HTTP 409)."""

    status_code = 409
    error_code = "CONFLICT_ERROR"
