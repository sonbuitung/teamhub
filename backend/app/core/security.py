"""
Tác dụng của file: Cung cấp các hàm bảo mật cốt lõi gồm băm mật khẩu (PBKDF2-HMAC-SHA256),
tạo và giải mã JWT Access Token (chuẩn RFC 7519 HS256), cùng hệ thống phân quyền theo vai trò (Owner, Admin, Member).
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from enum import Enum
from typing import Any

from app.core.config import get_settings
from app.core.exceptions import AuthenticationError, PermissionDeniedError


class Role(str, Enum):
    """Ba cấp độ vai trò của thành viên trong nhóm/dự án theo đặc tả đề tài."""

    OWNER = "owner"      # Trưởng nhóm: toàn quyền quản lý nhóm, xóa dự án, phân quyền
    ADMIN = "admin"      # Quản trị viên: quản lý thành viên, cột Kanban, lịch họp, công việc
    MEMBER = "member"    # Thành viên: trao đổi chat, tạo/cập nhật task, phản hồi lịch họp


ROLE_WEIGHTS: dict[Role, int] = {
    Role.MEMBER: 1,
    Role.ADMIN: 2,
    Role.OWNER: 3,
}


# Băm mật khẩu người dùng kèm salt ngẫu nhiên bằng thuật toán PBKDF2-HMAC-SHA256
def hash_password(plain_password: str, salt: str | None = None) -> str:
    active_salt = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac(
        "sha256",
        plain_password.encode("utf-8"),
        active_salt.encode("utf-8"),
        120_000,
    ).hex()
    return f"pbkdf2_sha256${active_salt}${derived}"


# Kiểm tra mật khẩu người dùng nhập vào so với chuỗi băm đã lưu bằng so sánh thời gian hằng số
def verify_password(plain_password: str, stored_hash: str) -> bool:
    parts = stored_hash.split("$")
    if len(parts) != 3 or parts[0] != "pbkdf2_sha256":
        return False
    salt = parts[1]
    expected_hash = hash_password(plain_password, salt=salt)
    return hmac.compare_digest(expected_hash, stored_hash)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * ((4 - len(encoded) % 4) % 4)
    return base64.urlsafe_b64decode((encoded + padding).encode("ascii"))


# Tạo JWT Access Token chuẩn HS256 chứa định danh người dùng (sub), vai trò và thời hạn hết hạn (exp)
def create_access_token(
    subject: str,
    extra_claims: dict[str, Any] | None = None,
    expires_in_minutes: int | None = None,
) -> str:
    settings = get_settings()
    now = int(time.time())
    ttl_seconds = (expires_in_minutes or settings.access_token_expire_minutes) * 60

    header = {"alg": settings.jwt_algorithm, "typ": "JWT"}
    payload: dict[str, Any] = {
        "sub": subject,
        "iat": now,
        "exp": now + ttl_seconds,
    }
    if extra_claims:
        payload.update(extra_claims)

    header_segment = _b64url_encode(
        json.dumps(header, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    payload_segment = _b64url_encode(
        json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    signing_input = f"{header_segment}.{payload_segment}".encode("ascii")
    signature = hmac.new(
        settings.jwt_secret_key.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()
    signature_segment = _b64url_encode(signature)
    return f"{header_segment}.{payload_segment}.{signature_segment}"


# Giải mã và kiểm tra chữ ký số cũng như thời hạn hiệu lực của JWT Access Token
def decode_access_token(token: str) -> dict[str, Any]:
    settings = get_settings()
    segments = token.split(".")
    if len(segments) != 3:
        raise AuthenticationError("Định dạng token xác thực không hợp lệ.")

    header_segment, payload_segment, signature_segment = segments
    signing_input = f"{header_segment}.{payload_segment}".encode("ascii")
    expected_sig = hmac.new(
        settings.jwt_secret_key.encode("utf-8"),
        signing_input,
        hashlib.sha256,
    ).digest()

    try:
        actual_sig = _b64url_decode(signature_segment)
        payload = json.loads(_b64url_decode(payload_segment).decode("utf-8"))
    except Exception as exc:
        raise AuthenticationError("Không thể giải mã token xác thực.") from exc

    if not hmac.compare_digest(expected_sig, actual_sig):
        raise AuthenticationError("Chữ ký token không hợp lệ.")

    exp = payload.get("exp")
    if isinstance(exp, (int, float)) and int(time.time()) > int(exp):
        raise AuthenticationError("Phiên đăng nhập đã hết hạn.")

    return payload


# Kiểm tra vai trò của thành viên có đạt mức quyền tối thiểu để thực hiện thao tác hay không
def ensure_minimum_role(actual_role: str | Role, minimum_role: Role, action_label: str = "") -> None:
    try:
        normalized_actual = Role(actual_role)
    except ValueError as exc:
        raise PermissionDeniedError("Vai trò người dùng không hợp lệ.") from exc

    if ROLE_WEIGHTS[normalized_actual] < ROLE_WEIGHTS[minimum_role]:
        suffix = f" ({action_label})" if action_label else ""
        raise PermissionDeniedError(
            f"Thao tác này{suffix} yêu cầu quyền tối thiểu '{minimum_role.value}', "
            f"nhưng vai trò hiện tại là '{normalized_actual.value}'."
        )
