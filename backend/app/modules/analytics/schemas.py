"""
Tác dụng của file: Định nghĩa các cấu trúc dữ liệu (Data Schemas) cho phân hệ Tổng quan dự án & Thống kê tiến độ.
Phục vụ trưởng nhóm và giảng viên theo dõi số lượng công việc theo trạng thái, công việc quá hạn và mức độ đóng góp của từng thành viên.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any


@dataclass
class StatusBreakdownItem:
    """Số lượng công việc thống kê theo từng cột trạng thái Kanban."""

    column_index: int
    column_key: str
    column_title: str
    task_count: int


@dataclass
class MemberContributionItem:
    """Chỉ số tham gia và đóng góp của từng thành viên trong dự án."""

    user_id: str
    full_name: str
    role: str
    assigned_tasks: int
    completed_tasks: int
    overdue_tasks: int
    messages_sent: int
    meetings_accepted: int


@dataclass
class ProjectProgressReport:
    """Báo cáo tổng hợp tiến độ dự án (tương ứng trang Tổng quan và mục Mở rộng 5.1 trong Proposal)."""

    project_id: str
    project_name: str
    reference_date: str
    total_tasks: int
    completed_tasks: int
    in_progress_tasks: int
    overdue_tasks_count: int
    completion_rate: int
    status_breakdown: list[dict[str, Any]]
    overdue_tasks: list[dict[str, Any]]
    member_contributions: list[dict[str, Any]]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
