"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Chat thời gian thực.
Bao gồm schema Tạo kênh/Tin nhắn trực tiếp (DM), Gửi/Sửa/Trả lời tin nhắn và Cập nhật trạng thái đang soạn tin (Typing).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.core.exceptions import ValidationError


@dataclass
class CreateChannelRequest:
    """Dữ liệu yêu cầu tạo kênh thảo luận mới hoặc cuộc trò chuyện trực tiếp (DM)."""

    name: str
    description: str = ""
    is_direct: bool = False
    participant_ids: list[str] = field(default_factory=list)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateChannelRequest":
        raw_name = str(data.get("name", "")).strip().lstrip("#")
        if not raw_name:
            raise ValidationError("Vui lòng nhập tên kênh trao đổi.")
        description = str(data.get("description", "")).strip()
        is_direct = bool(data.get("is_direct") if "is_direct" in data else data.get("isDirect", False))
        participants = data.get("participant_ids") or data.get("participantIds") or []
        return cls(
            name=raw_name,
            description=description,
            is_direct=is_direct,
            participant_ids=[str(uid) for uid in participants] if isinstance(participants, list) else [],
        )


@dataclass
class SendMessageRequest:
    """Dữ liệu yêu cầu gửi tin nhắn mới hoặc trả lời một tin nhắn có sẵn trong kênh."""

    content: str
    reply_to_id: str | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "SendMessageRequest":
        content = str(data.get("content", "")).strip()
        if not content:
            raise ValidationError("Nội dung tin nhắn không được để trống.")
        reply_to = data.get("reply_to_id") or data.get("replyToId")
        return cls(
            content=content,
            reply_to_id=str(reply_to).strip() if reply_to else None,
        )


@dataclass
class EditMessageRequest:
    """Dữ liệu yêu cầu chỉnh sửa nội dung tin nhắn đã gửi."""

    content: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "EditMessageRequest":
        content = str(data.get("content", "")).strip()
        if not content:
            raise ValidationError("Nội dung tin nhắn chỉnh sửa không được để trống.")
        return cls(content=content)


@dataclass
class TypingStateRequest:
    """Dữ liệu thông báo trạng thái thành viên đang soạn tin nhắn trong kênh."""

    is_typing: bool

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "TypingStateRequest":
        raw = data.get("is_typing") if "is_typing" in data else data.get("isTyping", True)
        return cls(is_typing=bool(raw))
