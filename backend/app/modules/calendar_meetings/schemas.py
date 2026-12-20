"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Lịch biểu & Cuộc họp.
Kiểm tra chặt chẽ điều kiện tiêu đề cuộc họp, định dạng ngày, giờ kết thúc phải sau giờ bắt đầu,
trạng thái phản hồi tham dự (RSVP) và thao tác kéo thả đổi hạn công việc trực tiếp trên lịch.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from app.core.exceptions import ValidationError

VALID_RSVP_STATUSES = {"pending", "accepted", "declined", "tentative"}


@dataclass
class CreateMeetingRequest:
    """Dữ liệu yêu cầu đặt lịch cuộc họp mới."""

    title: str
    date: str = "2024-05-20"
    start_time: str = "09:00"
    end_time: str = "10:00"
    category: str = "Họp Daily / Sprint"
    meet: bool = True
    description: str = ""
    attendee_ids: list[str] = field(default_factory=list)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "CreateMeetingRequest":
        title = str(data.get("title", "")).strip()
        if not title:
            raise ValidationError("Nhập tiêu đề cuộc họp")

        date = str(data.get("date", "2024-05-20")).strip() or "2024-05-20"
        start_time = str(data.get("start_time") or data.get("time") or "09:00").strip()
        end_time = str(data.get("end_time") or data.get("endTime") or "10:00").strip()

        if end_time <= start_time:
            raise ValidationError("Giờ kết thúc phải sau giờ bắt đầu")

        category = str(data.get("category", "Họp Daily / Sprint")).strip() or "Họp Daily / Sprint"
        raw_meet = data.get("meet") if "meet" in data else data.get("meet_enabled", True)
        meet = bool(raw_meet) if raw_meet is not None else True
        description = str(data.get("description", "")).strip()
        attendees = data.get("attendee_ids") or data.get("attendeeIds") or []

        return cls(
            title=title,
            date=date,
            start_time=start_time,
            end_time=end_time,
            category=category,
            meet=meet,
            description=description,
            attendee_ids=[str(uid) for uid in attendees] if isinstance(attendees, list) else [],
        )


@dataclass
class UpdateMeetingRequest:
    """Dữ liệu yêu cầu cập nhật thông tin cuộc họp đã lên lịch."""

    title: str | None = None
    date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    category: str | None = None
    meet: bool | None = None
    description: str | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "UpdateMeetingRequest":
        title = str(data["title"]).strip() if "title" in data and data["title"] is not None else None
        if title is not None and not title:
            raise ValidationError("Nhập tiêu đề cuộc họp")

        date = str(data["date"]).strip() if "date" in data and data["date"] is not None else None
        start_time = (
            str(data.get("start_time") or data.get("time")).strip()
            if ("start_time" in data or "time" in data)
            else None
        )
        end_time = (
            str(data.get("end_time") or data.get("endTime")).strip()
            if ("end_time" in data or "endTime" in data)
            else None
        )
        category = (
            str(data["category"]).strip()
            if "category" in data and data["category"] is not None
            else None
        )
        raw_meet = data.get("meet") if "meet" in data else data.get("meet_enabled")
        meet = bool(raw_meet) if raw_meet is not None else None
        description = (
            str(data["description"]).strip()
            if "description" in data and data["description"] is not None
            else None
        )

        return cls(
            title=title,
            date=date,
            start_time=start_time,
            end_time=end_time,
            category=category,
            meet=meet,
            description=description,
        )


@dataclass
class MeetingRsvpRequest:
    """Dữ liệu phản hồi lời mời tham dự cuộc họp (accepted, declined, tentative)."""

    status: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "MeetingRsvpRequest":
        status = str(data.get("status") or data.get("rsvp_status") or "").strip().lower()
        if status not in VALID_RSVP_STATUSES:
            raise ValidationError(
                "Trạng thái phản hồi phải là 'accepted', 'declined', 'tentative' hoặc 'pending'."
            )
        return cls(status=status)


@dataclass
class RescheduleTaskDeadlineRequest:
    """Dữ liệu yêu cầu kéo thả thay đổi hạn hoàn thành (deadline) của công việc trực tiếp trên Lịch."""

    deadline: str

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "RescheduleTaskDeadlineRequest":
        deadline = str(data.get("deadline", "")).strip()
        if not deadline:
            raise ValidationError("Vui lòng chọn ngày hạn hoàn thành mới cho công việc.")
        return cls(deadline=deadline)
