"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Workspace & Dự án (`/api/v1/workspaces` và `/api/v1/projects`).
Hỗ trợ tìm kiếm, lọc trạng thái/học kỳ, tạo/sửa/xóa dự án, tham gia bằng mã mời và quản lý phân quyền thành viên.
"""

from __future__ import annotations

from typing import Any

from app.core.framework import APIRouter, Depends, Query
from app.db.base import UserEntity
from app.modules.auth_users.router import get_current_user
from app.modules.projects.service import get_project_service

router = APIRouter(tags=["Workspaces & Projects"])


@router.get("/workspaces/current", summary="Lấy thông tin tổng quan Không gian làm việc hiện tại")
def get_current_workspace_endpoint(
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.get_workspace_summary("ktpm", viewer_user_id=current_user.id)


@router.get("/projects", summary="Lấy danh mục dự án mà người dùng hiện tại tham gia kèm bộ lọc và 4 chỉ số thống kê")
def list_projects_endpoint(
    search: str = Query(default=""),
    status: str = Query(default="all"),
    cohort: str = Query(default="all"),
    include_archived: bool = Query(default=False),
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.list_projects(
        actor_id=current_user.id,
        search=search,
        status=status,
        cohort=cohort,
        include_archived=bool(include_archived),
    )


@router.post("/projects", status_code=201, summary="Khởi tạo dự án mới trong Workspace")
def create_project_endpoint(
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.create_project(current_user.id, payload)


@router.post("/projects/join", summary="Tham gia vào một dự án bằng mã mời (Invitation Code)")
def join_project_endpoint(
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.join_project_by_invite_code(current_user.id, payload)


@router.get("/projects/{project_id}", summary="Lấy thông tin chi tiết của một dự án và danh sách thành viên")
def get_project_detail_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.get_project_detail(project_id, current_user.id)


@router.patch("/projects/{project_id}", summary="Chỉnh sửa thông tin dự án")
def update_project_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.update_project(project_id, current_user.id, payload)


@router.delete("/projects/{project_id}", summary="Xóa dự án (yêu cầu quyền Trưởng nhóm / Owner)")
def delete_project_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.delete_project(project_id, current_user.id)


@router.get("/projects/{project_id}/members", summary="Lấy danh sách thành viên và vai trò trong dự án")
def list_project_members_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> list[dict[str, Any]]:
    service = get_project_service()
    return service.list_project_members(project_id, current_user.id)


@router.patch(
    "/projects/{project_id}/members/{target_user_id}",
    summary="Phân quyền vai trò (owner, admin, member) cho thành viên trong dự án",
)
def update_member_role_endpoint(
    project_id: str,
    target_user_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.update_member_role(project_id, current_user.id, target_user_id, payload)


@router.delete(
    "/projects/{project_id}/members/{target_user_id}",
    summary="Xóa thành viên khỏi dự án hoặc tự rời dự án",
)
def remove_member_endpoint(
    project_id: str,
    target_user_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.remove_member(project_id, current_user.id, target_user_id)


@router.post(
    "/projects/{project_id}/invite-code/regenerate",
    summary="Tạo lại mã mời mới cho dự án (Admin/Owner)",
)
def regenerate_invite_code_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_project_service()
    return service.regenerate_invite_code(project_id, current_user.id)
