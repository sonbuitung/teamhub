"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Quản lý Công việc (Kanban & Task List).
Bao gồm schema tạo/cập nhật công việc, kéo thả chuyển cột/thứ tự (Drag & Drop), tùy chỉnh cột trạng thái và bình luận.
"""

from __future__ import annotations

import base64
import re
from dataclasses import dataclass, field
from typing import Any

from app.core.exceptions import ValidationError

VALID_PRIORITIES = {"low", "medium", "high"}
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024  # 10 MB
_SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._\-\u00C0-\u1EF9 ]+")


# Chuẩn hóa giới hạn WIP của cột Kanban (None = không giới hạn, hoặc số nguyên từ 1..99)
def parse_wip_limit(raw: Any) -> int | None:
    if raw is None or raw == "":
        return None
    try:
        value = int(raw)
    except (TypeError, ValueError) as exc:
        raise ValidationError("Giới hạn WIP phải là số nguyên từ 1 đến 99.") from exc
    if value == 0:
        return None
    if value < 1 or value > 99:
        raise ValidationError("Giới hạn WIP phải nằm trong khoảng 1 đến 99.")
    return value


# Làm sạch tên tệp đính kèm để ngăn path traversal và ký tự không hợp lệ
def sanitize_attachment_filename(raw_name: str) -> str:
    leaf = raw_name.replace("\\", "/").split("/")[-1].strip()
    cleaned = _SAFE_FILENAME_RE.sub("_", leaf).strip(". ")
    if not cleaned:
        raise ValidationError("Tên tệp đính kèm không hợp lệ.")
    return cleaned[:160]


@dataclass
class CreateTaskRequest:
    """Dữ liệu yêu cầu thêm công việc mới trên bảng Kanban hoặc chế độ Danh sách."""

    title: str
    description: str = ""
    column: int = 0
    priority: str = "medium"
    assignee: str = "Lê Minh Triết (Lead)"
    assignee_id: str | None = None
    deadline: str = "2025-05-28"
    labels: list[str] = field(default_factory=list)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateTaskRequest":
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValidationError("Nhập tiêu đề công việc")
        if len(title) > 200:
            raise ValidationError("Tiêu đề công việc tối đa 200 ký tự")

        description = str(data.get("description", "")).strip()
        try:
            column = int(data.get("column", data.get("column_index", 0)))
        except (TypeError, ValueError) as exc:
            raise ValidationError("Chỉ số cột bảng không hợp lệ.") from exc

        if column < 0:
            raise ValidationError("Chỉ số cột bảng phải lớn hơn hoặc bằng 0.")

        priority = str(data.get("priority", "medium")).strip().lower()
        if priority not in VALID_PRIORITIES:
            raise ValidationError("Mức độ ưu tiên phải là 'low', 'medium' hoặc 'high'.")

        assignee = str(data.get("assignee") or data.get("assigneeName") or "Chưa phân công").strip()
        assignee_id = data.get("assignee_id") or data.get("assigneeId")
        deadline = str(data.get("deadline", "2025-05-28")).strip() or "2025-05-28"
        raw_labels = data.get("labels", [])
        labels = [str(item).strip() for item in raw_labels if str(item).strip()] if isinstance(raw_labels, list) else []

        return cls(
            title=title,
            description=description,
            column=column,
            priority=priority,
            assignee=assignee,
            assignee_id=str(assignee_id) if assignee_id else None,
            deadline=deadline,
            labels=labels,
        )


@dataclass
class UpdateTaskRequest:
    """Dữ liệu yêu cầu chỉnh sửa thông tin công việc hoặc đánh dấu hoàn thành."""

    title: str | None = None
    description: str | None = None
    priority: str | None = None
    assignee: str | None = None
    assignee_id: str | None = None
    deadline: str | None = None
    labels: list[str] | None = None
    is_completed: bool | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateTaskRequest":
        title = str(data["title"]).strip() if "title" in data and data["title"] is not None else None
        if title is not None and not title:
            raise ValidationError("Nhập tiêu đề công việc")

        priority = (
            str(data["priority"]).strip().lower()
            if "priority" in data and data["priority"] is not None
            else None
        )
        if priority is not None and priority not in VALID_PRIORITIES:
            raise ValidationError("Mức độ ưu tiên phải là 'low', 'medium' hoặc 'high'.")

        description = (
            str(data["description"]).strip()
            if "description" in data and data["description"] is not None
            else None
        )
        assignee = (
            str(data.get("assignee") or data.get("assigneeName")).strip()
            if ("assignee" in data or "assigneeName" in data)
            else None
        )
        assignee_id = data.get("assignee_id") or data.get("assigneeId")
        deadline = (
            str(data["deadline"]).strip()
            if "deadline" in data and data["deadline"] is not None
            else None
        )
        raw_labels = data.get("labels")
        labels = (
            [str(item).strip() for item in raw_labels if str(item).strip()]
            if isinstance(raw_labels, list)
            else None
        )
        is_completed_raw = data.get("is_completed") if "is_completed" in data else data.get("isCompleted")
        is_completed = bool(is_completed_raw) if is_completed_raw is not None else None

        return cls(
            title=title,
            description=description,
            priority=priority,
            assignee=assignee,
            assignee_id=str(assignee_id) if assignee_id else None,
            deadline=deadline,
            labels=labels,
            is_completed=is_completed,
        )


@dataclass
class MoveTaskRequest:
    """Dữ liệu yêu cầu kéo thả công việc sang cột khác hoặc thay đổi vị trí thứ tự trong cột."""

    target_column: int
    target_position: int = 0

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "MoveTaskRequest":
        raw_col = data.get("target_column") if "target_column" in data else data.get("targetColumn", data.get("column"))
        if raw_col is None:
            raise ValidationError("Vui lòng chỉ định cột đích khi kéo thả công việc.")
        try:
            target_column = int(raw_col)
            target_position = int(
                data.get("target_position")
                if "target_position" in data
                else data.get("targetPosition", 0)
            )
        except (TypeError, ValueError) as exc:
            raise ValidationError("Vị trí cột hoặc thứ tự đích phải là số nguyên.") from exc

        if target_column < 0 or target_position < 0:
            raise ValidationError("Chỉ số cột và vị trí không được âm.")
        return cls(target_column=target_column, target_position=target_position)


@dataclass
class CreateKanbanColumnRequest:
    """Dữ liệu yêu cầu thêm cột trạng thái tùy chỉnh mới vào bảng Kanban của dự án."""

    title: str
    key: str = ""
    accent_color: str = "amber"
    wip_limit: int | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateKanbanColumnRequest":
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValidationError("Vui lòng nhập tên cột trạng thái Kanban.")
        key = str(data.get("key", "")).strip().lower() or title.lower().replace(" ", "_")[:24]
        accent = str(data.get("accent_color") or data.get("accentColor") or "amber").strip()
        raw_wip = data.get("wip_limit") if "wip_limit" in data else data.get("wipLimit")
        wip_limit = parse_wip_limit(raw_wip)
        return cls(title=title, key=key, accent_color=accent, wip_limit=wip_limit)


@dataclass
class ReorderKanbanColumnsRequest:
    """Dữ liệu yêu cầu đổi thứ tự các cột trạng thái trên bảng Kanban."""

    column_ids: list[str]

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "ReorderKanbanColumnsRequest":
        raw_ids = data.get("column_ids") if "column_ids" in data else data.get("columnIds")
        if not isinstance(raw_ids, list) or not raw_ids:
            raise ValidationError("Vui lòng cung cấp danh sách thứ tự cột Kanban hợp lệ.")
        normalized = [str(cid).strip() for cid in raw_ids if str(cid).strip()]
        if len(normalized) != len(raw_ids) or len(set(normalized)) != len(normalized):
            raise ValidationError("Danh sách mã cột Kanban không hợp lệ hoặc bị trùng lặp.")
        return cls(column_ids=normalized)


@dataclass
class CreateTaskCommentRequest:
    """Dữ liệu yêu cầu thêm bình luận mới vào một công việc."""

    content: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateTaskCommentRequest":
        content = str(data.get("content", "")).strip()
        if not content:
            raise ValidationError("Nội dung bình luận không được để trống.")
        return cls(content=content)


@dataclass
class CreateSubtaskRequest:
    """Dữ liệu yêu cầu thêm một đầu việc con (checklist item) vào công việc."""

    title: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateSubtaskRequest":
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValidationError("Vui lòng nhập tiêu đề công việc con.")
        if len(title) > 200:
            raise ValidationError("Tiêu đề công việc con tối đa 200 ký tự.")
        return cls(title=title)


@dataclass
class UpdateSubtaskRequest:
    """Dữ liệu yêu cầu sửa tiêu đề hoặc đánh dấu hoàn thành một công việc con."""

    title: str | None = None
    done: bool | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateSubtaskRequest":
        title = str(data["title"]).strip() if "title" in data and data["title"] is not None else None
        if title is not None and not title:
            raise ValidationError("Tiêu đề công việc con không được để trống.")
        if title is not None and len(title) > 200:
            raise ValidationError("Tiêu đề công việc con tối đa 200 ký tự.")
        done = bool(data["done"]) if "done" in data and data["done"] is not None else None
        if title is None and done is None:
            raise ValidationError("Cần cung cấp tiêu đề hoặc trạng thái hoàn thành để cập nhật.")
        return cls(title=title, done=done)


@dataclass
class UploadAttachmentRequest:
    """Dữ liệu tải tệp đính kèm lên công việc (dạng Base64, tối đa 10 MB)."""

    filename: str
    content_type: str
    raw_bytes: bytes

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UploadAttachmentRequest":
        filename = sanitize_attachment_filename(str(data.get("filename", "")))
        content_type = str(
            data.get("content_type") or data.get("contentType") or "application/octet-stream"
        ).strip() or "application/octet-stream"
        raw_b64 = str(data.get("content_base64") or data.get("contentBase64") or "").strip()
        if not raw_b64:
            raise ValidationError("Nội dung tệp đính kèm không được để trống.")
        if "," in raw_b64 and raw_b64.startswith("data:"):
            raw_b64 = raw_b64.split(",", 1)[1]
        try:
            raw_bytes = base64.b64decode(raw_b64, validate=True)
        except Exception as exc:
            raise ValidationError("Dữ liệu mã hóa tệp đính kèm không hợp lệ.") from exc
        if len(raw_bytes) == 0:
            raise ValidationError("Tệp đính kèm rỗng.")
        if len(raw_bytes) > MAX_ATTACHMENT_BYTES:
            raise ValidationError("Kích thước tệp đính kèm vượt quá giới hạn 10 MB.")
        return cls(filename=filename, content_type=content_type, raw_bytes=raw_bytes)
