"""
Tác dụng của file: Tiến trình xử lý nền (Background Notification Worker) lắng nghe sự kiện từ PubSubBroker.
Tự động tạo thông báo trong ứng dụng (In-App Notification), sinh tệp lịch chuẩn iCalendar (.ics)
và gửi email mời họp/nhắc lịch qua SMTP (khi cấu hình mật khẩu SMTP) kèm lưu hộp thư outbox để kiểm chứng.
"""

from __future__ import annotations

import logging
import os
import smtplib
import threading
import uuid
from dataclasses import asdict, dataclass
from email.message import EmailMessage
from typing import Any

from app.core.config import get_settings
from app.db.base import MeetingEntity, NotificationEntity
from app.db.session import get_db_store, utc_now_iso
from app.pubsub.broker import EventMessage, PubSubBroker

logger = logging.getLogger("teamhub.notification_worker")


@dataclass
class EmailOutboxItem:
    """Bản ghi Email đã được tiến trình nền xử lý và gửi đi (kèm nội dung tệp lịch .ics nếu là sự kiện họp)."""

    id: str
    recipient_email: str
    recipient_user_id: str
    subject: str
    body: str
    ics_attachment: str | None
    event_id: str
    sent_at: str
    smtp_dispatched: bool = False

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


# Sinh nội dung tệp lịch chuẩn RFC 5545 iCalendar (.ics) từ thông tin cuộc họp để đính kèm vào email mời họp
def generate_ics_calendar_content(meeting: MeetingEntity, project_name: str = "TeamHub") -> str:
    clean_date = meeting.date.replace("-", "")
    start_hhmm = meeting.start_time.replace(":", "") + "00"
    end_hhmm = meeting.end_time.replace(":", "") + "00"
    dtstart = f"{clean_date}T{start_hhmm}"
    dtend = f"{clean_date}T{end_hhmm}"
    status = "CANCELLED" if meeting.status == "cancelled" else "CONFIRMED"

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//TeamHub Collaboration Platform//HUST//VI",
        "CALSCALE:GREGORIAN",
        "METHOD:REQUEST",
        "BEGIN:VEVENT",
        f"UID:{meeting.id}@teamhub.edu.vn",
        f"SUMMARY:[{project_name}] {meeting.title}",
        f"DTSTART:{dtstart}",
        f"DTEND:{dtend}",
        f"DESCRIPTION:{meeting.description or meeting.category}",
        f"LOCATION:{meeting.meet_link or 'TeamHub Online Workspace'}",
        f"STATUS:{status}",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\r\n".join(lines)


# Gửi email thực tế qua máy chủ SMTP (kèm file .ics) trên luồng nền không chặn request API
def _dispatch_smtp_async(item: EmailOutboxItem) -> None:
    settings = get_settings()
    if not settings.smtp_password or os.environ.get("TEAMHUB_TEST_MODE") == "1":
        return

    def _send() -> None:
        try:
            msg = EmailMessage()
            msg["Subject"] = item.subject
            msg["From"] = settings.email_from
            msg["To"] = item.recipient_email
            msg.set_content(item.body)
            if item.ics_attachment:
                msg.add_attachment(
                    item.ics_attachment.encode("utf-8"),
                    maintype="text",
                    subtype="calendar",
                    filename="invite.ics",
                )
            with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
                smtp.starttls()
                smtp.login(settings.smtp_user, settings.smtp_password)
                smtp.send_message(msg)
            item.smtp_dispatched = True
        except Exception as exc:
            logger.warning("Gửi email SMTP tới %s thất bại: %s", item.recipient_email, exc)

    threading.Thread(target=_send, daemon=True).start()


class NotificationWorker:
    """
    Tiến trình xử lý nền đăng ký lắng nghe các sự kiện từ PubSubBroker:
    - `meeting.created`, `meeting.updated`, `meeting.cancelled`, `meeting.reminder`:
      Phát thông báo in-app và gửi email kèm tệp lịch `.ics` tới toàn bộ thành viên liên quan.
    - `task.created`, `task.moved`, `task.updated`, `task.deadline_changed`:
      Phát thông báo đồng bộ tiến độ công việc cho thành viên được giao và nhóm.
    """

    def __init__(self, broker: PubSubBroker) -> None:
        self.broker = broker
        self.email_outbox: list[EmailOutboxItem] = []
        self._delivered_dedup: set[str] = set()
        self.broker.subscribe("meeting.*", self.handle_meeting_event)
        self.broker.subscribe("task.*", self.handle_task_event)

    # Xử lý sự kiện cuộc họp (tạo mới, cập nhật, hủy bỏ, nhắc lịch trước giờ họp) và phân phối thông báo + email
    def handle_meeting_event(self, event: EventMessage) -> None:
        if event.topic == "meeting.rsvp":
            return
        store = get_db_store()
        meeting_id = str(event.payload.get("meeting_id", ""))
        meeting = store.meetings.get(meeting_id)
        project = store.projects.get(event.project_id)
        if not meeting or not project:
            return

        action_titles = {
            "meeting.created": f"Lời mời họp mới: {meeting.title}",
            "meeting.updated": f"Cập nhật lịch họp: {meeting.title}",
            "meeting.cancelled": f"Đã hủy cuộc họp: {meeting.title}",
            "meeting.reminder": f"Nhắc lịch họp sắp diễn ra: {meeting.title}",
        }
        title = action_titles.get(event.topic, f"Thông báo cuộc họp: {meeting.title}")
        body = (
            f"Dự án {project.name} ({meeting.date} {meeting.start_time}-{meeting.end_time}). "
            f"Danh mục: {meeting.category}."
        )
        ics_content = generate_ics_calendar_content(meeting, project_name=project.name)

        recipient_ids = event.payload.get("recipient_ids")
        if not recipient_ids:
            recipient_ids = [m.user_id for m in store.get_project_members(event.project_id)]

        changed = False
        for user_id in recipient_ids:
            dedup_token = f"{event.idempotency_key}:{user_id}"
            if dedup_token in self._delivered_dedup:
                continue
            self._delivered_dedup.add(dedup_token)
            changed = True

            notif_id = f"notif-{uuid.uuid4().hex[:10]}"
            store.notifications[notif_id] = NotificationEntity(
                id=notif_id,
                user_id=user_id,
                project_id=event.project_id,
                event_type=event.topic,
                title=title,
                body=body,
                channel_delivery="in_app+email",
                is_read=False,
                metadata={
                    "meetingId": meeting.id,
                    "date": meeting.date,
                    "startTime": meeting.start_time,
                    "endTime": meeting.end_time,
                    "meetLink": meeting.meet_link,
                },
                created_at=utc_now_iso(),
            )

            user = store.users.get(user_id)
            if user:
                mail_item = EmailOutboxItem(
                    id=f"mail-{uuid.uuid4().hex[:10]}",
                    recipient_email=user.email,
                    recipient_user_id=user.id,
                    subject=f"[TeamHub - {project.code}] {title}",
                    body=body,
                    ics_attachment=ics_content,
                    event_id=event.id,
                    sent_at=utc_now_iso(),
                )
                self.email_outbox.append(mail_item)
                _dispatch_smtp_async(mail_item)

        if changed:
            store.persist()

    # Xử lý sự kiện thay đổi trên bảng công việc Kanban và gửi thông báo in-app cho thành viên liên quan
    def handle_task_event(self, event: EventMessage) -> None:
        if event.topic in {"task.deleted"}:
            return
        store = get_db_store()
        task_id = str(event.payload.get("task_id", ""))
        task = store.tasks.get(task_id)
        if not task:
            return

        members = [m.user_id for m in store.get_project_members(event.project_id)]
        title = str(event.payload.get("summary", f"Cập nhật công việc: {task.title}"))

        changed = False
        for user_id in members:
            if user_id == event.actor_id and len(members) > 1:
                continue
            dedup_token = f"{event.idempotency_key}:{user_id}"
            if dedup_token in self._delivered_dedup:
                continue
            self._delivered_dedup.add(dedup_token)
            changed = True

            notif_id = f"notif-{uuid.uuid4().hex[:10]}"
            store.notifications[notif_id] = NotificationEntity(
                id=notif_id,
                user_id=user_id,
                project_id=event.project_id,
                event_type=event.topic,
                title=title,
                body=f"Công việc '{task.title}' (Ưu tiên: {task.priority}, Hạn: {task.deadline}).",
                channel_delivery="in_app",
                is_read=False,
                metadata={"taskId": task.id, "columnIndex": task.column_index},
                created_at=utc_now_iso(),
            )

        if changed:
            store.persist()


_ACTIVE_WORKER: NotificationWorker | None = None


def get_notification_worker(broker: PubSubBroker | None = None) -> NotificationWorker:
    global _ACTIVE_WORKER
    if _ACTIVE_WORKER is None:
        from app.pubsub.broker import get_pubsub_broker

        active_broker = broker or get_pubsub_broker()
        _ACTIVE_WORKER = NotificationWorker(active_broker)
    return _ACTIVE_WORKER


def reset_notification_worker(broker: PubSubBroker) -> NotificationWorker:
    global _ACTIVE_WORKER
    _ACTIVE_WORKER = NotificationWorker(broker)
    return _ACTIVE_WORKER
