"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Quản lý Dự án & Thành viên nhóm.
Đảm bảo các quy tắc kiểm tra hợp lệ (tên dự án 1..100 ký tự, mô tả <= 500 ký tự, nhãn <= 60 ký tự, vai trò thành viên).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.core.exceptions import ValidationError
from app.core.security import Role

VALID_PROJECT_STATUSES = {"active", "paused", "done"}
VALID_ACCENTS = {"amber", "sky", "purple", "emerald"}


@dataclass
class CreateProjectRequest:
    """Dữ liệu yêu cầu khởi tạo một dự án mới."""

    name: str
    description: str = ""
    deadline: str = "Chưa đặt hạn chót"
    tag: str = "HK2 - 2024"
    accent: str = "amber"
    workspace_id: str = "ktpm"

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateProjectRequest":
        name = str(data.get("name", "")).strip()
        description = str(data.get("description", "")).strip()
        deadline = str(data.get("deadline", "")).strip() or "Chưa đặt hạn chót"
        tag = str(data.get("tag", "")).strip() or "HK2 - 2024"
        accent = str(data.get("accent", "amber")).strip() or "amber"
        workspace_id = str(data.get("workspace_id") or data.get("workspaceId") or "ktpm").strip()

        if not name:
            raise ValidationError("Vui lòng nhập tên dự án")
        if len(name) > 100:
            raise ValidationError("Tên dự án tối đa 100 ký tự")
        if len(description) > 500:
            raise ValidationError("Mô tả tối đa 500 ký tự")
        if len(tag) > 60:
            raise ValidationError("Nhãn tối đa 60 ký tự")
        if accent not in VALID_ACCENTS:
            accent = "amber"

        return cls(
            name=name,
            description=description,
            deadline=deadline,
            tag=tag,
            accent=accent,
            workspace_id=workspace_id,
        )


@dataclass
class UpdateProjectRequest:
    """Dữ liệu yêu cầu cập nhật thông tin dự án hiện có."""

    name: str | None = None
    description: str | None = None
    deadline: str | None = None
    tag: str | None = None
    status: str | None = None
    status_label: str | None = None
    archived: bool | None = None
    favorite: bool | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateProjectRequest":
        name = str(data["name"]).strip() if "name" in data and data["name"] is not None else None
        description = (
            str(data["description"]).strip()
            if "description" in data and data["description"] is not None
            else None
        )
        deadline = (
            str(data["deadline"]).strip()
            if "deadline" in data and data["deadline"] is not None
            else None
        )
        tag = str(data["tag"]).strip() if "tag" in data and data["tag"] is not None else None
        status = (
            str(data["status"]).strip()
            if "status" in data and data["status"] is not None
            else None
        )
        status_label = (
            str(data.get("status_label") or data.get("statusLabel")).strip()
            if ("status_label" in data or "statusLabel" in data)
            else None
        )
        archived = bool(data["archived"]) if "archived" in data and data["archived"] is not None else None
        favorite = bool(data["favorite"]) if "favorite" in data and data["favorite"] is not None else None

        if name is not None:
            if not name:
                raise ValidationError("Vui lòng nhập tên dự án")
            if len(name) > 100:
                raise ValidationError("Tên dự án tối đa 100 ký tự")
        if description is not None and len(description) > 500:
            raise ValidationError("Mô tả tối đa 500 ký tự")
        if tag is not None and len(tag) > 60:
            raise ValidationError("Nhãn tối đa 60 ký tự")
        if status is not None and status not in VALID_PROJECT_STATUSES:
            raise ValidationError("Trạng thái dự án phải là 'active', 'paused' hoặc 'done'.")

        return cls(
            name=name,
            description=description,
            deadline=deadline,
            tag=tag,
            status=status,
            status_label=status_label,
            archived=archived,
            favorite=favorite,
        )


@dataclass
class JoinByInviteCodeRequest:
    """Dữ liệu yêu cầu tham gia dự án bằng mã mời (Invitation Code)."""

    invite_code: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "JoinByInviteCodeRequest":
        code = str(data.get("invite_code") or data.get("inviteCode") or "").strip().upper()
        if not code:
            raise ValidationError("Vui lòng nhập mã mời tham gia dự án.")
        return cls(invite_code=code)


@dataclass
class UpdateMemberRoleRequest:
    """Dữ liệu yêu cầu phân quyền vai trò (owner, admin, member) cho thành viên trong dự án."""

    role: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateMemberRoleRequest":
        raw_role = str(data.get("role", "")).strip().lower()
        if raw_role not in {r.value for r in Role}:
            raise ValidationError("Vai trò thành viên chỉ chấp nhận 'owner', 'admin' hoặc 'member'.")
        return cls(role=raw_role)
