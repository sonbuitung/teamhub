"""
Tác dụng của file: Khởi tạo phân hệ `calendar_meetings` phụ trách Lịch biểu chung, Đặt lịch họp và Thông báo Publish/Subscribe.
"""

from app.modules.calendar_meetings.router import router
from app.modules.calendar_meetings.service import CalendarMeetingService, get_calendar_meeting_service

__all__ = ["router", "CalendarMeetingService", "get_calendar_meeting_service"]
