"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu đầu vào/đầu ra (Data Schemas) cho phân hệ Xác thực & Người dùng.
Bao gồm schema Đăng ký, Đăng nhập bằng Email, Đăng nhập bằng Google, Cập nhật ngôn ngữ/hồ sơ và Phản hồi Token.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

from app.core.exceptions import ValidationError


@dataclass
class RegisterRequest:
    """Dữ liệu yêu cầu đăng ký tài khoản mới."""

    email: str
    full_name: str
    password: str
    preferred_language: str = "vi"

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "RegisterRequest":
        email = str(data.get("email", "")).strip().lower()
        full_name = str(data.get("full_name") or data.get("fullName") or "").strip()
        password = str(data.get("password", ""))
        preferred_language = str(
            data.get("preferred_language") or data.get("preferredLanguage") or "vi"
        ).strip().lower()

        if not email or "@" not in email:
            raise ValidationError("Vui lòng nhập địa chỉ email hợp lệ.")
        if not full_name:
            raise ValidationError("Vui lòng nhập họ và tên người dùng.")
        if len(password) < 6:
            raise ValidationError("Mật khẩu phải có ít nhất 6 ký tự.")
        if preferred_language not in {"vi", "en"}:
            raise ValidationError("Ngôn ngữ giao diện chỉ hỗ trợ 'vi' hoặc 'en'.")

        return cls(
            email=email,
            full_name=full_name,
            password=password,
            preferred_language=preferred_language,
        )


@dataclass
class LoginRequest:
    """Dữ liệu yêu cầu đăng nhập bằng email và mật khẩu."""

    email: str
    password: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "LoginRequest":
        email = str(data.get("email", "")).strip().lower()
        password = str(data.get("password", ""))
        if not email or not password:
            raise ValidationError("Vui lòng nhập đầy đủ email và mật khẩu.")
        return cls(email=email, password=password)


@dataclass
class GoogleAuthRequest:
    """Dữ liệu yêu cầu đăng nhập/đăng ký nhanh qua tài khoản Google."""

    email: str
    full_name: str
    google_id_token: str = "mock-google-token"
    preferred_language: str = "vi"

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "GoogleAuthRequest":
        email = str(data.get("email", "")).strip().lower()
        full_name = str(data.get("full_name") or data.get("fullName") or "").strip()
        google_id_token = str(
            data.get("google_id_token") or data.get("googleIdToken") or "mock-google-token"
        ).strip()
        preferred_language = str(
            data.get("preferred_language") or data.get("preferredLanguage") or "vi"
        ).strip().lower()
        if not email or "@" not in email or not full_name:
            raise ValidationError("Thông tin tài khoản Google không hợp lệ.")
        return cls(
            email=email,
            full_name=full_name,
            google_id_token=google_id_token,
            preferred_language=preferred_language if preferred_language in {"vi", "en"} else "vi",
        )


@dataclass
class UpdateProfileRequest:
    """Dữ liệu yêu cầu cập nhật tên hiển thị, ngôn ngữ (vi/en) hoặc trạng thái trực tuyến."""

    full_name: str | None = None
    preferred_language: str | None = None
    is_online: bool | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateProfileRequest":
        full_name = data.get("full_name") if "full_name" in data else data.get("fullName")
        lang = (
            data.get("preferred_language")
            if "preferred_language" in data
            else data.get("preferredLanguage")
        )
        is_online = data.get("is_online") if "is_online" in data else data.get("isOnline")

        if lang is not None and str(lang).lower() not in {"vi", "en"}:
            raise ValidationError("Ngôn ngữ giao diện chỉ hỗ trợ 'vi' hoặc 'en'.")
        return cls(
            full_name=str(full_name).strip() if full_name is not None else None,
            preferred_language=str(lang).lower() if lang is not None else None,
            is_online=bool(is_online) if is_online is not None else None,
        )


@dataclass
class AuthTokenResponse:
    """Cấu trúc phản hồi sau khi đăng nhập hoặc đăng ký thành công."""

    access_token: str
    token_type: str
    user: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
