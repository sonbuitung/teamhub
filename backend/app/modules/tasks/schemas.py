"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Quản lý Công việc (Kanban & Task List).
Bao gồm schema tạo/cập nhật công việc, kéo thả chuyển cột/thứ tự (Drag & Drop), tùy chỉnh cột trạng thái và bình luận.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.core.exceptions import ValidationError

VALID_PRIORITIES = {"low", "medium", "high"}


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

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateKanbanColumnRequest":
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValidationError("Vui lòng nhập tên cột trạng thái Kanban.")
        key = str(data.get("key", "")).strip().lower() or title.lower().replace(" ", "_")[:24]
        accent = str(data.get("accent_color") or data.get("accentColor") or "amber").strip()
        return cls(title=title, key=key, accent_color=accent)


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
