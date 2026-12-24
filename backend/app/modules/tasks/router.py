"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Bảng công việc Kanban & Chế độ Danh sách
(`/api/v1/projects/{project_id}/tasks` và `/columns`).
"""

from __future__ import annotations

from typing import Any
from urllib.parse import quote

from app.core.framework import APIRouter, Depends, Query, Response
from app.db.base import UserEntity
from app.modules.auth_users.router import get_current_user, get_current_user_or_query_token
from app.modules.tasks.service import get_task_service

router = APIRouter(tags=["Kanban & Tasks"])


@router.get(
    "/projects/{project_id}/columns",
    summary="Lấy danh sách các cột trạng thái trên bảng Kanban của dự án",
)
def list_columns_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_task_service()
    return service.list_columns(project_id, current_user.id)


@router.post(
    "/projects/{project_id}/columns",
    status_code=201,
    summary="Thêm cột trạng thái tùy chỉnh mới vào bảng Kanban (Admin/Owner)",
)
def create_column_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.create_column(project_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/columns/reorder",
    summary="Kéo thả đổi thứ tự các cột Kanban trong dự án",
)
def reorder_columns_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_task_service()
    return service.reorder_columns(project_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/columns/{column_id}",
    summary="Đổi tên hoặc màu cột Kanban (Admin/Owner)",
)
def update_column_endpoint(
    project_id: str,
    column_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.update_column(project_id, column_id, current_user.id, payload)


@router.delete(
    "/projects/{project_id}/columns/{column_id}",
    summary="Xóa cột Kanban tùy chỉnh (Admin/Owner)",
)
def delete_column_endpoint(
    project_id: str,
    column_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.delete_column(project_id, column_id, current_user.id)


@router.get(
    "/projects/{project_id}/tasks",
    summary="Lấy danh sách công việc theo chế độ Kanban và Danh sách kèm bộ lọc từ khóa, ưu tiên, người thực hiện",
)
def list_tasks_endpoint(
    project_id: str,
    search: str = Query(default=""),
    priority: str = Query(default=""),
    assignee: str = Query(default=""),
    column: int | None = Query(default=None),
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.list_tasks(
        project_id,
        actor_id=current_user.id,
        search=search,
        priority=priority,
        assignee=assignee,
        column=column,
    )


@router.post(
    "/projects/{project_id}/tasks",
    status_code=201,
    summary="Tạo công việc mới trên bảng Kanban hoặc chế độ Danh sách",
)
def create_task_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.create_task(project_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/tasks/{task_id}",
    summary="Cập nhật nội dung, mức độ ưu tiên, người thực hiện hoặc hạn hoàn thành công việc",
)
def update_task_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.update_task(project_id, task_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/tasks/{task_id}/move",
    summary="Kéo thả công việc sang cột trạng thái khác hoặc thay đổi thứ tự trong cột",
)
def move_task_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.move_task(project_id, task_id, current_user.id, payload)


@router.delete(
    "/projects/{project_id}/tasks/{task_id}",
    summary="Xóa một công việc khỏi dự án",
)
def delete_task_endpoint(
    project_id: str,
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.delete_task(project_id, task_id, current_user.id)


@router.get(
    "/projects/{project_id}/tasks/{task_id}/comments",
    summary="Lấy danh sách bình luận trao đổi trong một công việc",
)
def list_task_comments_endpoint(
    project_id: str,
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_task_service()
    return service.list_comments(project_id, task_id, current_user.id)


@router.post(
    "/projects/{project_id}/tasks/{task_id}/comments",
    status_code=201,
    summary="Thêm bình luận mới vào công việc",
)
def add_task_comment_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.add_comment(
        project_id,
        task_id,
        current_user.id,
        current_user.full_name,
        payload,
    )


@router.post(
    "/projects/{project_id}/tasks/{task_id}/subtasks",
    status_code=201,
    summary="Thêm công việc con (checklist) vào công việc",
)
def add_subtask_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.add_subtask(project_id, task_id, current_user.id, payload)


@router.patch(
    "/projects/{project_id}/tasks/{task_id}/subtasks/{subtask_id}",
    summary="Cập nhật tiêu đề hoặc trạng thái hoàn thành công việc con",
)
def update_subtask_endpoint(
    project_id: str,
    task_id: str,
    subtask_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.update_subtask(project_id, task_id, subtask_id, current_user.id, payload)


@router.delete(
    "/projects/{project_id}/tasks/{task_id}/subtasks/{subtask_id}",
    summary="Xóa một công việc con khỏi công việc",
)
def delete_subtask_endpoint(
    project_id: str,
    task_id: str,
    subtask_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.delete_subtask(project_id, task_id, subtask_id, current_user.id)


@router.post(
    "/projects/{project_id}/tasks/{task_id}/attachments",
    status_code=201,
    summary="Tải lên tệp đính kèm cho công việc (tối đa 10 MB)",
)
def upload_attachment_endpoint(
    project_id: str,
    task_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.upload_attachment(
        project_id,
        task_id,
        current_user.id,
        current_user.full_name,
        payload,
    )


@router.get(
    "/projects/{project_id}/tasks/{task_id}/attachments/{attachment_id}",
    summary="Tải xuống hoặc xem trước tệp đính kèm của công việc",
)
def download_attachment_endpoint(
    project_id: str,
    task_id: str,
    attachment_id: str,
    current_user: UserEntity = Depends(get_current_user_or_query_token),
) -> Response:
    service = get_task_service()
    raw_bytes, content_type, filename = service.get_attachment_file(
        project_id,
        task_id,
        attachment_id,
        current_user.id,
    )
    disposition = "inline" if content_type.startswith("image/") else "attachment"
    return Response(
        content=raw_bytes,
        media_type=content_type,
        headers={
            "Content-Disposition": f"{disposition}; filename*=UTF-8''{quote(filename)}",
        },
    )


@router.delete(
    "/projects/{project_id}/tasks/{task_id}/attachments/{attachment_id}",
    summary="Xóa tệp đính kèm khỏi công việc",
)
def delete_attachment_endpoint(
    project_id: str,
    task_id: str,
    attachment_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_task_service()
    return service.delete_attachment(project_id, task_id, attachment_id, current_user.id)


@router.get(
    "/projects/{project_id}/tasks/{task_id}/activities",
    summary="Lấy lịch sử hoạt động của công việc (mới nhất trước)",
)
def list_task_activities_endpoint(
    project_id: str,
    task_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_task_service()
    return service.list_activities(project_id, task_id, current_user.id)
