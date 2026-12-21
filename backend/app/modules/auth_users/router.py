"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Xác thực & Người dùng (`/api/v1/auth` và `/api/v1/users`).
Bao gồm đăng ký, đăng nhập Email, đăng nhập Google, xem/cập nhật hồ sơ cá nhân và quản lý thông báo.
"""

from __future__ import annotations

from typing import Any

from app.core.framework import APIRouter, Depends, Header, Query
from app.db.base import UserEntity
from app.modules.auth_users.service import get_auth_user_service

router = APIRouter(tags=["Auth & Users"])


# Dependency trích xuất người dùng hiện tại từ JWT Bearer token (bắt buộc xác thực)
def get_current_user(authorization: str | None = Header(default=None)) -> UserEntity:
    service = get_auth_user_service()
    return service.resolve_user_from_header(authorization)


# Dependency trích xuất người dùng từ Authorization header hoặc query param ?token= (cho link tải .ics)
def get_current_user_or_query_token(
    authorization: str | None = Header(default=None),
    token: str | None = Query(default=None),
) -> UserEntity:
    service = get_auth_user_service()
    if authorization:
        return service.resolve_user_from_header(authorization)
    return service.resolve_user_from_token(token)


@router.post("/auth/register", status_code=201, summary="Đăng ký tài khoản người dùng mới")
def register_endpoint(payload: dict[str, Any]) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.register_user(payload).to_dict()


@router.post("/auth/login", summary="Đăng nhập bằng Email và Mật khẩu")
def login_endpoint(payload: dict[str, Any]) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.login_user(payload).to_dict()


@router.post("/auth/google", summary="Đăng nhập hoặc đăng ký nhanh bằng tài khoản Google")
def google_login_endpoint(payload: dict[str, Any]) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.login_with_google(payload).to_dict()


@router.post("/auth/logout", summary="Đăng xuất và cập nhật trạng thái ngoại tuyến")
def logout_endpoint(current_user: UserEntity = Depends(get_current_user)) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.logout_user(current_user.id)


@router.get("/users/me", summary="Lấy thông tin hồ sơ người dùng đang đăng nhập")
def get_me_endpoint(current_user: UserEntity = Depends(get_current_user)) -> dict[str, Any]:
    return current_user.to_public_dict()


@router.patch("/users/me", summary="Cập nhật tên hiển thị, ngôn ngữ (vi/en) hoặc trạng thái trực tuyến")
def update_me_endpoint(
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.update_profile(current_user.id, payload)


@router.get("/users", summary="Lấy danh sách thành viên trong hệ thống")
def list_users_endpoint(
    _current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_auth_user_service()
    return service.list_users()


@router.get("/users/me/notifications", summary="Lấy danh sách thông báo của người dùng hiện tại")
def list_my_notifications_endpoint(
    unread_only: bool = Query(default=False),
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_auth_user_service()
    return service.list_user_notifications(current_user.id, unread_only=bool(unread_only))


@router.patch(
    "/users/me/notifications/read-all",
    summary="Đánh dấu toàn bộ thông báo của người dùng hiện tại là đã đọc",
)
def mark_all_notifications_read_endpoint(
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.mark_all_notifications_read(current_user.id)


@router.patch(
    "/users/me/notifications/{notification_id}/read",
    summary="Đánh dấu một thông báo là đã đọc",
)
def mark_notification_read_endpoint(
    notification_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_auth_user_service()
    return service.mark_notification_read(current_user.id, notification_id)
