"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Bảng công việc Kanban & Chế độ Danh sách
(`/api/v1/projects/{project_id}/tasks` và `/columns`).
"""

from __future__ import annotations

from typing import Any

from app.core.framework import APIRouter, Depends, Query
from app.db.base import UserEntity
from app.modules.auth_users.router import get_current_user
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
