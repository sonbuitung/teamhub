"""
Tác dụng của file: Bộ lập lịch chạy nền tự động quét các cuộc họp sắp diễn ra theo cửa sổ nhắc trước giờ họp
(MEETING_REMINDER_MINUTES_BEFORE) và kích hoạt sự kiện `meeting.reminder` chống trùng lặp qua PubSubBroker.
"""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta

from app.core.config import get_settings
from app.db.session import get_db_store
from app.modules.calendar_meetings.service import get_calendar_meeting_service

logger = logging.getLogger("teamhub.reminder_scheduler")


# Quét một lượt toàn bộ cuộc họp đang hoạt động và phát nhắc lịch nếu sắp bắt đầu trong khoảng cấu hình
def scan_and_dispatch_upcoming_reminders(now: datetime | None = None) -> int:
    settings = get_settings()
    store = get_db_store()
    service = get_calendar_meeting_service()
    current = now or datetime.now()
    window_end = current + timedelta(minutes=settings.meeting_reminder_minutes_before)
    dispatched = 0

    for meeting in list(store.meetings.values()):
        if meeting.status != "scheduled":
            continue
        try:
            meeting_start = datetime.strptime(f"{meeting.date} {meeting.start_time}", "%Y-%m-%d %H:%M")
        except ValueError:
            continue
        if current <= meeting_start <= window_end:
            result = service.trigger_meeting_reminder(
                meeting.project_id,
                meeting.id,
                actor_id=meeting.organizer_id,
            )
            if result.get("reminderDispatched"):
                dispatched += 1
    return dispatched


# Vòng lặp nền bất đồng bộ chạy xuyên suốt vòng đời FastAPI lifespan
async def run_reminder_scheduler(stop_event: asyncio.Event, interval_seconds: int = 60) -> None:
    logger.info("Bộ lập lịch nhắc họp nền đã khởi động (chu kỳ %ds).", interval_seconds)
    while not stop_event.is_set():
        try:
            scan_and_dispatch_upcoming_reminders()
        except Exception as exc:
            logger.warning("Lỗi khi quét nhắc lịch họp tự động: %s", exc)
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=interval_seconds)
        except asyncio.TimeoutError:
            continue
