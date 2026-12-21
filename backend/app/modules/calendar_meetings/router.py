"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Lịch biểu & Cuộc họp
(`/api/v1/projects/{project_id}/meetings` và `/calendar`).
"""

from __future__ import annotations

from typing import Any

from app.core.framework import APIRouter, Depends, PlainTextResponse, Query
from app.db.base import UserEntity
from app.modules.auth_users.router import get_current_user, get_current_user_or_query_token
from app.modules.calendar_meetings.service import get_calendar_meeting_service

router = APIRouter(tags=["Calendar & Meetings (Pub/Sub)"])


@router.get(
    "/projects/{project_id}/meetings",
    summary="Lấy danh sách các cuộc họp của dự án",
)
def list_meetings_endpoint(
    project_id: str,
    include_cancelled: bool = Query(default=False),
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_calendar_meeting_service()
    return service.list_meetings(
        project_id,
        actor_id=current_user.id,
        include_cancelled=bool(include_cancelled),
    )


@router.post(
    "/projects/{project_id}/meetings",
    status_code=201,
    summary="Đặt lịch cuộc họp mới, tự động sinh link Meet và phát thông báo Publish/Subscribe",
)
def create_meeting_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.create_meeting(project_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/meetings/{meeting_id}",
    summary="Cập nhật lịch họp và phát thông báo thay đổi qua Publish/Subscribe",
)
def update_meeting_endpoint(
    project_id: str,
    meeting_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.update_meeting(project_id, meeting_id, current_user.id, payload)


@router.delete(
    "/projects/{project_id}/meetings/{meeting_id}",
    summary="Hủy cuộc họp và phát thông báo hủy qua Publish/Subscribe",
)
def cancel_meeting_endpoint(
    project_id: str,
    meeting_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.cancel_meeting(project_id, meeting_id, current_user.id)


@router.post(
    "/projects/{project_id}/meetings/{meeting_id}/rsvp",
    summary="Phản hồi lời mời tham dự cuộc họp (accepted, declined, tentative)",
)
def rsvp_meeting_endpoint(
    project_id: str,
    meeting_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.respond_to_meeting(project_id, meeting_id, current_user.id, payload)


@router.post(
    "/projects/{project_id}/meetings/{meeting_id}/remind",
    summary="Kích hoạt gửi thông báo & email nhắc trước giờ họp (chống trùng lặp)",
)
def trigger_meeting_reminder_endpoint(
    project_id: str,
    meeting_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.trigger_meeting_reminder(project_id, meeting_id, current_user.id)


@router.get(
    "/projects/{project_id}/meetings/{meeting_id}/ics",
    summary="Tải tệp lịch chuẩn iCalendar (.ics) của cuộc họp",
)
def export_meeting_ics_endpoint(
    project_id: str,
    meeting_id: str,
    current_user: UserEntity = Depends(get_current_user_or_query_token),
) -> PlainTextResponse:
    service = get_calendar_meeting_service()
    ics_text = service.export_meeting_ics(project_id, meeting_id, actor_id=current_user.id)
    return PlainTextResponse(
        content=ics_text,
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="{meeting_id}.ics"'},
    )


@router.get(
    "/projects/{project_id}/calendar",
    summary="Lấy Lịch biểu chung hiển thị cả Công việc và Cuộc họp theo ngày/tuần/tháng",
)
def get_unified_calendar_endpoint(
    project_id: str,
    view: str = Query(default="week"),
    start_date: str = Query(default=""),
    end_date: str = Query(default=""),
    only_my_tasks: bool = Query(default=False),
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.get_unified_calendar(
        project_id,
        current_user_id=current_user.id,
        view=view,
        start_date=start_date,
        end_date=end_date,
        only_my_tasks=bool(only_my_tasks),
    )


@router.patch(
    "/projects/{project_id}/calendar/tasks/{task_id}/deadline",
    summary="Kéo thả thay đổi thời hạn công việc trực tiếp trên Lịch biểu",
)
def reschedule_task_on_calendar_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_calendar_meeting_service()
    return service.reschedule_task_on_calendar(project_id, task_id, current_user.id, payload)
