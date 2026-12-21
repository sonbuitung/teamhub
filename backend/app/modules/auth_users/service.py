"""
Tác dụng của file: Xử lý toàn bộ logic nghiệp vụ của phân hệ Xác thực & Người dùng (AuthUserService).
Đảm nhận đăng ký tài khoản, xác thực mật khẩu, đăng nhập Google, cấp phát JWT token,
quản lý ngôn ngữ giao diện (Việt/Anh) và truy vấn hộp thư thông báo cá nhân.
"""

from __future__ import annotations

import uuid
from dataclasses import asdict
from typing import Any

from app.core.exceptions import AuthenticationError, ConflictError, NotFoundError
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.db.base import UserEntity
from app.db.session import DatabaseStore, get_db_store, utc_now_iso
from app.modules.auth_users.schemas import (
    AuthTokenResponse,
    GoogleAuthRequest,
    LoginRequest,
    RegisterRequest,
    UpdateProfileRequest,
)


# Tạo chữ viết tắt (Initials) từ họ và tên người dùng để hiển thị avatar
def build_initials(full_name: str) -> str:
    words = [w for w in full_name.replace("(", " ").replace(")", " ").split() if w]
    if not words:
        return "TH"
    if len(words) == 1:
        return words[0][:2].upper()
    return f"{words[0][0]}{words[-1][0]}".upper()


class AuthUserService:
    """Dịch vụ nghiệp vụ quản lý người dùng, phiên đăng nhập và thông báo cá nhân."""

    def __init__(self, store: DatabaseStore | None = None) -> None:
        self.store = store or get_db_store()

    # Đăng ký người dùng mới bằng email, kiểm tra trùng lặp và trả về JWT token
    def register_user(self, payload: RegisterRequest | dict[str, Any]) -> AuthTokenResponse:
        req = payload if isinstance(payload, RegisterRequest) else RegisterRequest.from_dict(payload)
        if self.store.get_user_by_email(req.email) is not None:
            raise ConflictError(f"Email '{req.email}' đã được đăng ký trong hệ thống.")

        new_user = UserEntity(
            id=f"user-{uuid.uuid4().hex[:10]}",
            email=req.email,
            full_name=req.full_name,
            initials=build_initials(req.full_name),
            password_hash=hash_password(req.password),
            system_role="member",
            avatar_index=(len(self.store.users) % 10) + 1,
            preferred_language=req.preferred_language,
            is_online=True,
            created_at=utc_now_iso(),
        )
        self.store.save_user(new_user)
        self.store.persist()
        token = create_access_token(
            subject=new_user.id,
            extra_claims={"email": new_user.email, "role": new_user.system_role},
        )
        return AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=new_user.to_public_dict(),
        )

    # Xác thực thông tin đăng nhập email/mật khẩu và phát hành JWT access token
    def login_user(self, payload: LoginRequest | dict[str, Any]) -> AuthTokenResponse:
        req = payload if isinstance(payload, LoginRequest) else LoginRequest.from_dict(payload)
        user = self.store.get_user_by_email(req.email)
        if user is None or not verify_password(req.password, user.password_hash):
            raise AuthenticationError("Email hoặc mật khẩu không chính xác.")

        user.is_online = True
        self.store.persist()
        token = create_access_token(
            subject=user.id,
            extra_claims={"email": user.email, "role": user.system_role},
        )
        return AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=user.to_public_dict(),
        )

    # Đăng nhập hoặc tự động khởi tạo tài khoản khi người dùng xác thực qua Google OAuth
    def login_with_google(self, payload: GoogleAuthRequest | dict[str, Any]) -> AuthTokenResponse:
        req = (
            payload
            if isinstance(payload, GoogleAuthRequest)
            else GoogleAuthRequest.from_dict(payload)
        )
        user = self.store.get_user_by_email(req.email)
        if user is None:
            user = UserEntity(
                id=f"user-{uuid.uuid4().hex[:10]}",
                email=req.email,
                full_name=req.full_name,
                initials=build_initials(req.full_name),
                password_hash=hash_password(req.google_id_token),
                system_role="member",
                avatar_index=(len(self.store.users) % 10) + 1,
                preferred_language=req.preferred_language,
                is_online=True,
                created_at=utc_now_iso(),
            )
            self.store.save_user(user)
        else:
            user.is_online = True
        self.store.persist()

        token = create_access_token(
            subject=user.id,
            extra_claims={"email": user.email, "role": user.system_role, "provider": "google"},
        )
        return AuthTokenResponse(
            access_token=token,
            token_type="bearer",
            user=user.to_public_dict(),
        )

    # Giải mã JWT access token thuần (dùng cho cả HTTP Header, WebSocket và tải file .ics)
    def resolve_user_from_token(self, token: str | None) -> UserEntity:
        cleaned = (token or "").strip()
        if not cleaned:
            raise AuthenticationError("Thiếu thông tin xác thực Authorization Bearer token.")
        claims = decode_access_token(cleaned)
        user_id = str(claims.get("sub", ""))
        user = self.store.users.get(user_id)
        if user is None:
            raise AuthenticationError("Tài khoản gắn với token không còn tồn tại.")
        return user

    # Xác định người dùng hiện tại bắt buộc từ header Authorization Bearer JWT
    def resolve_user_from_header(self, authorization: str | None = None) -> UserEntity:
        if not authorization:
            raise AuthenticationError("Thiếu thông tin xác thực Authorization Bearer token.")

        parts = authorization.strip().split(" ", 1)
        if len(parts) != 2 or parts[0].lower() != "bearer":
            raise AuthenticationError("Header Authorization phải có định dạng 'Bearer <token>'.")

        return self.resolve_user_from_token(parts[1])

    def update_profile(
        self,
        user_id: str,
        payload: UpdateProfileRequest | dict[str, Any],
    ) -> dict[str, Any]:
        req = (
            payload
            if isinstance(payload, UpdateProfileRequest)
            else UpdateProfileRequest.from_dict(payload)
        )
        user = self.store.users.get(user_id)
        if user is None:
            raise NotFoundError(f"Không tìm thấy người dùng '{user_id}'.")

        if req.full_name:
            user.full_name = req.full_name
            user.initials = build_initials(req.full_name)
        if req.preferred_language:
            user.preferred_language = req.preferred_language
        if req.is_online is not None:
            user.is_online = req.is_online

        self.store.persist()
        return user.to_public_dict()

    def logout_user(self, user_id: str) -> dict[str, Any]:
        user = self.store.users.get(user_id)
        if user is None:
            raise NotFoundError(f"Không tìm thấy người dùng '{user_id}'.")
        user.is_online = False
        self.store.persist()
        return {"loggedOut": True, "userId": user_id}

    def list_users(self) -> list[dict[str, Any]]:
        return [u.to_public_dict() for u in self.store.users.values()]

    def list_user_notifications(self, user_id: str, unread_only: bool = False) -> list[dict[str, Any]]:
        items = [
            asdict(n)
            for n in self.store.notifications.values()
            if n.user_id == user_id and (not unread_only or not n.is_read)
        ]
        items.sort(key=lambda item: item["created_at"], reverse=True)
        return items

    def mark_notification_read(self, user_id: str, notification_id: str) -> dict[str, Any]:
        notif = self.store.notifications.get(notification_id)
        if notif is None or notif.user_id != user_id:
            raise NotFoundError(f"Không tìm thấy thông báo '{notification_id}'.")
        notif.is_read = True
        self.store.persist()
        return asdict(notif)

    def mark_all_notifications_read(self, user_id: str) -> dict[str, Any]:
        count = 0
        for notif in self.store.notifications.values():
            if notif.user_id == user_id and not notif.is_read:
                notif.is_read = True
                count += 1
        if count > 0:
            self.store.persist()
        return {"markedCount": count}


def get_auth_user_service() -> AuthUserService:
    return AuthUserService(get_db_store())
