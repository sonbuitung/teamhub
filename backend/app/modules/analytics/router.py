"""
Tác dụng của file: Khai báo các REST API Endpoint cho phân hệ Tổng quan dự án & Thống kê tiến độ
(`/api/v1/projects/{project_id}/overview` và `/analytics`).
"""

from __future__ import annotations

from typing import Any

from app.core.framework import APIRouter, Depends, Query
from app.db.base import UserEntity
from app.modules.analytics.service import get_analytics_service
from app.modules.auth_users.router import get_current_user

router = APIRouter(tags=["Project Overview & Progress Analytics"])


@router.get(
    "/projects/{project_id}/overview",
    summary="Lấy báo cáo tổng quan dự án và thống kê tiến độ công việc, quá hạn, đóng góp thành viên",
)
def get_project_overview_endpoint(
    project_id: str,
    reference_date: str | None = Query(default=None),
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_analytics_service()
    return service.get_project_overview_report(
        project_id,
        actor_id=current_user.id,
        reference_date=reference_date,
    )
