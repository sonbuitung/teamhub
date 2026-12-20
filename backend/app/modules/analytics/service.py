"""
Tác dụng của file: Xử lý logic nghiệp vụ của phân hệ Tổng quan dự án & Thống kê tiến độ (AnalyticsService).
Tổng hợp số lượng công việc theo trạng thái, phát hiện công việc quá hạn so với ngày tham chiếu
và đánh giá mức độ đóng góp (công việc, tin nhắn trao đổi, tham dự cuộc họp) của từng thành viên.
"""

from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any

from app.core.exceptions import NotFoundError
from app.db.session import DatabaseStore, get_db_store
from app.modules.analytics.schemas import (
    MemberContributionItem,
    ProjectProgressReport,
    StatusBreakdownItem,
)


class AnalyticsService:
    """Dịch vụ nghiệp vụ tổng hợp số liệu thống kê tiến độ và báo cáo đóng góp thành viên."""

    def __init__(self, store: DatabaseStore | None = None) -> None:
        self.store = store or get_db_store()

    # Tổng hợp báo cáo tiến độ toàn diện của dự án (trạng thái công việc, quá hạn, đóng góp thành viên)
    def get_project_overview_report(
        self,
        project_id: str,
        reference_date: str | None = None,
    ) -> dict[str, Any]:
        project = self.store.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        ref_date = reference_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
        tasks = self.store.get_project_tasks(project_id)
        columns = self.store.kanban_columns.get(project_id, [])

        total_tasks = len(tasks)
        completed_tasks = sum(
            1 for t in tasks if t.is_completed or self.store.is_done_column(project_id, t.column_index)
        )
        in_progress_tasks = total_tasks - completed_tasks
        completion_rate = round((completed_tasks / total_tasks) * 100) if total_tasks > 0 else 0

        overdue_entities = [
            t
            for t in tasks
            if not (t.is_completed or self.store.is_done_column(project_id, t.column_index))
            and t.deadline < ref_date
        ]

        status_breakdown: list[dict[str, Any]] = []
        for col in sorted(columns, key=lambda c: c.position):
            count = sum(1 for t in tasks if t.column_index == col.position)
            status_breakdown.append(
                asdict(
                    StatusBreakdownItem(
                        column_index=col.position,
                        column_key=col.key,
                        column_title=col.title,
                        task_count=count,
                    )
                )
            )

        project_messages = [
            m
            for m in self.store.messages.values()
            if m.project_id == project_id and not m.is_deleted
        ]
        project_meeting_ids = {
            m.id for m in self.store.get_project_meetings(project_id) if m.status != "cancelled"
        }

        member_contributions: list[dict[str, Any]] = []
        for member in self.store.get_project_members(project_id):
            user = self.store.users.get(member.user_id)
            if not user:
                continue

            user_tasks = [
                t
                for t in tasks
                if t.assignee_id == user.id or user.full_name.lower() in t.assignee_name.lower()
            ]
            user_completed = sum(
                1
                for t in user_tasks
                if t.is_completed or self.store.is_done_column(project_id, t.column_index)
            )
            user_overdue = sum(
                1
                for t in user_tasks
                if not (t.is_completed or self.store.is_done_column(project_id, t.column_index))
                and t.deadline < ref_date
            )
            user_msgs = sum(1 for m in project_messages if m.sender_id == user.id)
            user_meetings = sum(
                1
                for (mid, uid), att in self.store.meeting_attendees.items()
                if mid in project_meeting_ids
                and uid == user.id
                and att.rsvp_status == "accepted"
            )

            member_contributions.append(
                asdict(
                    MemberContributionItem(
                        user_id=user.id,
                        full_name=user.full_name,
                        role=member.role,
                        assigned_tasks=len(user_tasks),
                        completed_tasks=user_completed,
                        overdue_tasks=user_overdue,
                        messages_sent=user_msgs,
                        meetings_accepted=user_meetings,
                    )
                )
            )

        report = ProjectProgressReport(
            project_id=project.id,
            project_name=project.name,
            reference_date=ref_date,
            total_tasks=total_tasks,
            completed_tasks=completed_tasks,
            in_progress_tasks=in_progress_tasks,
            overdue_tasks_count=len(overdue_entities),
            completion_rate=completion_rate,
            status_breakdown=status_breakdown,
            overdue_tasks=[
                {
                    "id": t.id,
                    "title": t.title,
                    "assignee": t.assignee_name,
                    "deadline": t.deadline,
                    "priority": t.priority,
                    "column": t.column_index,
                }
                for t in overdue_entities
            ],
            member_contributions=member_contributions,
        )
        return report.to_dict()


def get_analytics_service() -> AnalyticsService:
    return AnalyticsService(get_db_store())
