"""
Tác dụng của file: Xử lý toàn bộ logic nghiệp vụ của phân hệ Lịch biểu & Cuộc họp (CalendarMeetingService).
Bao gồm: đặt/sửa/hủy cuộc họp, tự động sinh liên kết Google Meet, phát sự kiện qua cơ chế Publish/Subscribe
(để tiến trình nền gửi thông báo in-app và email đính kèm tệp lịch .ics), phản hồi tham dự (RSVP),
nhắc lịch tự động không trùng lặp và hiển thị Lịch chung kết hợp cả Công việc lẫn Cuộc họp.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from app.core.security import Role
from app.db.base import MeetingAttendeeEntity, MeetingEntity
from app.db.session import DatabaseStore, get_db_store, utc_now_iso
from app.modules.calendar_meetings.schemas import (
    CreateMeetingRequest,
    MeetingRsvpRequest,
    RescheduleTaskDeadlineRequest,
    UpdateMeetingRequest,
)
from app.pubsub.broker import PubSubBroker, get_pubsub_broker
from app.pubsub.notification_worker import generate_ics_calendar_content


class CalendarMeetingService:
    """Dịch vụ nghiệp vụ quản lý cuộc họp, thông báo Publish/Subscribe và Lịch biểu chung."""

    def __init__(
        self,
        store: DatabaseStore | None = None,
        broker: PubSubBroker | None = None,
    ) -> None:
        self.store = store or get_db_store()
        self.broker = broker or get_pubsub_broker()

    def _require_meeting_modifier(self, project_id: str, actor_id: str, meeting: MeetingEntity, action_label: str) -> None:
        _, role = self.store.require_project_member(project_id, actor_id)
        if meeting.organizer_id != actor_id and role not in {Role.OWNER.value, Role.ADMIN.value}:
            raise PermissionDeniedError(
                f"Chỉ người tạo cuộc họp, Quản trị viên hoặc Trưởng nhóm mới có thể {action_label}."
            )

    def serialize_meeting(self, meeting: MeetingEntity) -> dict[str, Any]:
        attendees = []
        for att in self.store.get_meeting_attendees(meeting.id):
            user = self.store.users.get(att.user_id)
            attendees.append(
                {
                    "userId": att.user_id,
                    "fullName": user.full_name if user else att.user_id,
                    "email": user.email if user else "",
                    "rsvpStatus": att.rsvp_status,
                    "respondedAt": att.responded_at,
                }
            )
        return {
            "id": meeting.id,
            "projectId": meeting.project_id,
            "title": meeting.title,
            "date": meeting.date,
            "time": meeting.start_time,
            "startTime": meeting.start_time,
            "endTime": meeting.end_time,
            "category": meeting.category,
            "meet": meeting.meet_enabled,
            "meetLink": meeting.meet_link,
            "description": meeting.description,
            "status": meeting.status,
            "organizerId": meeting.organizer_id,
            "attendees": attendees,
            "createdAt": meeting.created_at,
        }

    def list_meetings(
        self,
        project_id: str,
        actor_id: str,
        include_cancelled: bool = False,
    ) -> list[dict[str, Any]]:
        self.store.require_project_member(project_id, actor_id)
        meetings = self.store.get_project_meetings(project_id)
        return [
            self.serialize_meeting(m)
            for m in meetings
            if include_cancelled or m.status != "cancelled"
        ]

    # Tạo cuộc họp mới, tự động sinh mã phòng Google Meet và phát sự kiện `meeting.created` qua PubSubBroker
    def create_meeting(
        self,
        project_id: str,
        organizer_id: str,
        payload: CreateMeetingRequest | dict[str, Any],
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, organizer_id)
        req = (
            payload
            if isinstance(payload, CreateMeetingRequest)
            else CreateMeetingRequest.from_dict(payload)
        )
        meeting_id = f"meet-{uuid.uuid4().hex[:8]}"
        short_token = meeting_id.split("-")[1][:3]
        meet_link = f"https://meet.google.com/thb-{short_token}-xyz" if req.meet else ""

        meeting = MeetingEntity(
            id=meeting_id,
            project_id=project_id,
            title=req.title,
            date=req.date,
            start_time=req.start_time,
            end_time=req.end_time,
            category=req.category,
            meet_enabled=req.meet,
            meet_link=meet_link,
            description=req.description,
            status="scheduled",
            organizer_id=organizer_id,
            created_at=utc_now_iso(),
        )
        self.store.meetings[meeting.id] = meeting

        recipient_ids = req.attendee_ids or [
            m.user_id for m in self.store.get_project_members(project_id)
        ]
        if organizer_id not in recipient_ids:
            recipient_ids.append(organizer_id)

        for uid in recipient_ids:
            self.store.meeting_attendees[(meeting.id, uid)] = MeetingAttendeeEntity(
                meeting_id=meeting.id,
                user_id=uid,
                rsvp_status="accepted" if uid == organizer_id else "pending",
                responded_at=utc_now_iso() if uid == organizer_id else None,
            )

        self.store.persist()
        self.broker.publish(
            topic="meeting.created",
            project_id=project_id,
            actor_id=organizer_id,
            payload={
                "meeting_id": meeting.id,
                "recipient_ids": recipient_ids,
            },
            idempotency_key=f"meeting.created:{meeting.id}",
        )
        return self.serialize_meeting(meeting)

    # Cập nhật thông tin cuộc họp, kiểm tra quyền (người tạo hoặc Admin/Owner), khung giờ và phát sự kiện `meeting.updated`
    def update_meeting(
        self,
        project_id: str,
        meeting_id: str,
        actor_id: str,
        payload: UpdateMeetingRequest | dict[str, Any],
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        meeting = self.store.meetings.get(meeting_id)
        if meeting is None or meeting.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy cuộc họp '{meeting_id}' trong dự án '{project_id}'.")
        self._require_meeting_modifier(project_id, actor_id, meeting, "chỉnh sửa cuộc họp")

        req = (
            payload
            if isinstance(payload, UpdateMeetingRequest)
            else UpdateMeetingRequest.from_dict(payload)
        )
        new_start = req.start_time if req.start_time is not None else meeting.start_time
        new_end = req.end_time if req.end_time is not None else meeting.end_time
        if new_end <= new_start:
            raise ValidationError("Giờ kết thúc phải sau giờ bắt đầu")

        if req.title is not None:
            meeting.title = req.title
        if req.date is not None:
            meeting.date = req.date
        meeting.start_time = new_start
        meeting.end_time = new_end
        if req.category is not None:
            meeting.category = req.category
        if req.description is not None:
            meeting.description = req.description
        if req.meet is not None:
            meeting.meet_enabled = req.meet
            if req.meet and not meeting.meet_link:
                meeting.meet_link = f"https://meet.google.com/thb-{meeting.id[-3:]}-upd"
            elif not req.meet:
                meeting.meet_link = ""

        self.store.persist()
        recipient_ids = [att.user_id for att in self.store.get_meeting_attendees(meeting.id)]
        self.broker.publish(
            topic="meeting.updated",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "meeting_id": meeting.id,
                "recipient_ids": recipient_ids,
            },
        )
        return self.serialize_meeting(meeting)

    # Hủy cuộc họp (người tạo hoặc Admin/Owner) và phát sự kiện `meeting.cancelled` qua PubSubBroker
    def cancel_meeting(
        self,
        project_id: str,
        meeting_id: str,
        actor_id: str,
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        meeting = self.store.meetings.get(meeting_id)
        if meeting is None or meeting.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy cuộc họp '{meeting_id}' trong dự án '{project_id}'.")
        self._require_meeting_modifier(project_id, actor_id, meeting, "hủy cuộc họp")

        meeting.status = "cancelled"
        self.store.persist()
        recipient_ids = [att.user_id for att in self.store.get_meeting_attendees(meeting.id)]
        self.broker.publish(
            topic="meeting.cancelled",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "meeting_id": meeting.id,
                "recipient_ids": recipient_ids,
            },
            idempotency_key=f"meeting.cancelled:{meeting.id}",
        )
        return self.serialize_meeting(meeting)

    # Ghi nhận phản hồi tham gia cuộc họp (RSVP) của thành viên
    def respond_to_meeting(
        self,
        project_id: str,
        meeting_id: str,
        user_id: str,
        payload: MeetingRsvpRequest | dict[str, Any],
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, user_id)
        meeting = self.store.meetings.get(meeting_id)
        if meeting is None or meeting.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy cuộc họp '{meeting_id}'.")

        req = (
            payload
            if isinstance(payload, MeetingRsvpRequest)
            else MeetingRsvpRequest.from_dict(payload)
        )
        att = self.store.meeting_attendees.get((meeting_id, user_id))
        if att is None:
            att = MeetingAttendeeEntity(
                meeting_id=meeting_id,
                user_id=user_id,
                rsvp_status=req.status,
                responded_at=utc_now_iso(),
            )
            self.store.meeting_attendees[(meeting_id, user_id)] = att
        else:
            att.rsvp_status = req.status
            att.responded_at = utc_now_iso()

        self.store.persist()
        serialized = self.serialize_meeting(meeting)
        self.broker.publish(
            topic="meeting.rsvp",
            project_id=project_id,
            actor_id=user_id,
            payload={"meeting_id": meeting.id, "user_id": user_id, "rsvp_status": req.status},
        )
        return serialized

    # Kích hoạt nhắc lịch tự động cho một cuộc họp (sử dụng idempotency key để đảm bảo không bao giờ gửi trùng lặp)
    def trigger_meeting_reminder(
        self,
        project_id: str,
        meeting_id: str,
        actor_id: str,
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        meeting = self.store.meetings.get(meeting_id)
        if meeting is None or meeting.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy cuộc họp '{meeting_id}'.")

        recipient_ids = [
            att.user_id
            for att in self.store.get_meeting_attendees(meeting_id)
            if att.rsvp_status != "declined"
        ]
        event = self.broker.publish(
            topic="meeting.reminder",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "meeting_id": meeting.id,
                "recipient_ids": recipient_ids,
            },
            idempotency_key=f"meeting.reminder:{meeting.id}:{meeting.date}:{meeting.start_time}",
        )
        return {
            "meetingId": meeting.id,
            "reminderDispatched": event is not None,
            "deduplicated": event is None,
            "recipientCount": len(recipient_ids),
        }

    def export_meeting_ics(self, project_id: str, meeting_id: str, actor_id: str) -> str:
        self.store.require_project_member(project_id, actor_id)
        meeting = self.store.meetings.get(meeting_id)
        if meeting is None or meeting.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy cuộc họp '{meeting_id}'.")
        project = self.store.projects[project_id]
        return generate_ics_calendar_content(meeting, project_name=project.name)

    # Tổng hợp dữ liệu Lịch biểu chung (Calendar) kết hợp cả Cuộc họp và Hạn công việc theo ngày/tuần/tháng
    def get_unified_calendar(
        self,
        project_id: str,
        *,
        current_user_id: str,
        view: str = "week",
        start_date: str = "",
        end_date: str = "",
        only_my_tasks: bool = False,
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, current_user_id)
        current_user = self.store.users.get(current_user_id)

        meetings = [
            m
            for m in self.store.get_project_meetings(project_id)
            if m.status != "cancelled"
        ]
        tasks = self.store.get_project_tasks(project_id)

        if start_date:
            meetings = [m for m in meetings if m.date >= start_date]
            tasks = [t for t in tasks if t.deadline >= start_date]
        if end_date:
            meetings = [m for m in meetings if m.date <= end_date]
            tasks = [t for t in tasks if t.deadline <= end_date]

        if only_my_tasks and current_user:
            tasks = [
                t
                for t in tasks
                if t.assignee_id == current_user_id
                or current_user.full_name.lower() in t.assignee_name.lower()
            ]

        calendar_events: list[dict[str, Any]] = []
        for meeting in meetings:
            serialized_meeting = self.serialize_meeting(meeting)
            calendar_events.append(
                {
                    "id": meeting.id,
                    "eventType": "meeting",
                    "title": meeting.title,
                    "date": meeting.date,
                    "startTime": meeting.start_time,
                    "endTime": meeting.end_time,
                    "category": meeting.category,
                    "meet": meeting.meet_enabled,
                    "meetLink": meeting.meet_link,
                    "description": meeting.description,
                    "status": meeting.status,
                    "organizerId": meeting.organizer_id,
                    "attendees": serialized_meeting["attendees"],
                }
            )
        for task in tasks:
            calendar_events.append(
                {
                    "id": task.id,
                    "eventType": "task_deadline",
                    "title": task.title,
                    "date": task.deadline,
                    "priority": task.priority,
                    "assignee": task.assignee_name,
                    "isCompleted": task.is_completed,
                    "column": task.column_index,
                }
            )

        calendar_events.sort(key=lambda item: (item["date"], item.get("startTime", "23:59")))
        return {
            "projectId": project_id,
            "view": view,
            "onlyMyTasks": only_my_tasks,
            "meetingCount": len(meetings),
            "taskDeadlineCount": len(tasks),
            "events": calendar_events,
        }

    # Kéo thả để thay đổi thời hạn (deadline) của công việc trực tiếp trên Lịch biểu chung
    def reschedule_task_on_calendar(
        self,
        project_id: str,
        task_id: str,
        actor_id: str,
        payload: RescheduleTaskDeadlineRequest | dict[str, Any],
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}' trong dự án '{project_id}'.")

        req = (
            payload
            if isinstance(payload, RescheduleTaskDeadlineRequest)
            else RescheduleTaskDeadlineRequest.from_dict(payload)
        )
        old_deadline = task.deadline
        task.deadline = req.deadline
        task.updated_at = utc_now_iso()
        self.store.persist()

        self.broker.publish(
            topic="task.deadline_changed",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "task_id": task.id,
                "old_deadline": old_deadline,
                "new_deadline": req.deadline,
                "summary": f"Đã dời hạn công việc '{task.title}' sang ngày {req.deadline}",
            },
        )
        return {
            "taskId": task.id,
            "projectId": project_id,
            "title": task.title,
            "oldDeadline": old_deadline,
            "deadline": task.deadline,
            "updatedAt": task.updated_at,
        }


def get_calendar_meeting_service() -> CalendarMeetingService:
    return CalendarMeetingService(get_db_store(), get_pubsub_broker())
