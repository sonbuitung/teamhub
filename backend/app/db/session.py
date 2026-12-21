"""
Tác dụng của file: Quản lý phiên làm việc và kho dữ liệu (DatabaseStore / Repository Layer) cho toàn bộ Backend.
Hỗ trợ truy vấn có chỉ mục, kiểm toàn vẹn khóa ngoại, đồng bộ bền vững xuống PostgreSQL/SQLite qua SQLAlchemy
và tự động tính toán thống kê tiến độ dự án khi công việc thay đổi.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

from app.core.config import get_settings
from app.core.exceptions import NotFoundError, PermissionDeniedError
from app.core.security import Role, ensure_minimum_role
from app.db.base import (
    ChannelEntity,
    KanbanColumnEntity,
    MeetingAttendeeEntity,
    MeetingEntity,
    MessageEntity,
    NotificationEntity,
    ProjectEntity,
    ProjectMemberEntity,
    TaskCommentEntity,
    TaskEntity,
    UserEntity,
    WorkspaceEntity,
)
from app.db.persistence import create_persistence_backend

if TYPE_CHECKING:
    from app.db.persistence import SQLPersistenceBackend


def utc_now_iso() -> str:
    """Trả về chuỗi thời gian chuẩn ISO-8601 theo múi giờ UTC."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class DatabaseStore:
    """
    Kho dữ liệu quan hệ phục vụ các phân hệ nghiệp vụ của Backend TeamHub.
    Hỗ trợ chạy đồng bộ xuống PostgreSQL / SQLite thông qua tầng SQLPersistenceBackend
    hoặc chạy hoàn toàn trong bộ nhớ (memory://) cho kiểm thử đơn vị độc lập.
    """

    def __init__(self, persistence: SQLPersistenceBackend | None = None) -> None:
        self._persistence = persistence
        self.storage_engine: str = persistence.engine_label if persistence else "memory"
        self.users: dict[str, UserEntity] = {}
        self.users_by_email: dict[str, str] = {}
        self.workspaces: dict[str, WorkspaceEntity] = {}
        self.projects: dict[str, ProjectEntity] = {}
        self.project_members: dict[tuple[str, str], ProjectMemberEntity] = {}
        self.kanban_columns: dict[str, list[KanbanColumnEntity]] = {}
        self.tasks: dict[str, TaskEntity] = {}
        self.task_comments: dict[str, list[TaskCommentEntity]] = {}
        self.channels: dict[str, ChannelEntity] = {}
        self.messages: dict[str, MessageEntity] = {}
        self.meetings: dict[str, MeetingEntity] = {}
        self.meeting_attendees: dict[tuple[str, str], MeetingAttendeeEntity] = {}
        self.notifications: dict[str, NotificationEntity] = {}
        self.typing_states: dict[tuple[str, str], set[str]] = {}

    # Ghi đồng bộ trạng thái kho dữ liệu xuống PostgreSQL/SQLite khi persistence đang bật
    def persist(self) -> None:
        if self._persistence is not None:
            self._persistence.save_store(self)

    def save_user(self, user: UserEntity) -> UserEntity:
        self.users[user.id] = user
        self.users_by_email[user.email.lower()] = user.id
        return user

    def get_user_by_email(self, email: str) -> UserEntity | None:
        user_id = self.users_by_email.get(email.strip().lower())
        return self.users.get(user_id) if user_id else None

    # Tìm dự án linh hoạt theo ID, Mã viết tắt (code) hoặc Tên dự án (không phân biệt chữ hoa/thường)
    def resolve_project(self, project_ref: str) -> ProjectEntity | None:
        cleaned = project_ref.strip()
        if not cleaned:
            return None
        if cleaned in self.projects:
            return self.projects[cleaned]
        lowered = cleaned.lower()
        for proj in self.projects.values():
            if (
                proj.id.lower() == lowered
                or proj.code.lower() == lowered
                or proj.name.lower() == lowered
            ):
                return proj
        return None

    # Xác định chỉ số cột Hoàn thành (key='done') của một dự án để không bị lệch khi thêm cột tùy chỉnh
    def get_done_column_index(self, project_id: str) -> int:
        columns = sorted(self.kanban_columns.get(project_id, []), key=lambda c: c.position)
        for col in columns:
            if col.key == "done":
                return col.position
        return columns[-1].position if columns else 3

    def is_done_column(self, project_id: str, column_index: int) -> bool:
        return column_index == self.get_done_column_index(project_id)

    def get_project_members(self, project_id: str) -> list[ProjectMemberEntity]:
        return [
            member
            for (pid, _uid), member in self.project_members.items()
            if pid == project_id
        ]

    def get_member_role(self, project_id: str, user_id: str) -> str | None:
        member = self.project_members.get((project_id, user_id))
        return member.role if member else None

    # Kiểm tra dự án tồn tại, người dùng là thành viên và đạt vai trò tối thiểu (nếu yêu cầu)
    def require_project_member(
        self,
        project_id: str,
        user_id: str,
        *,
        minimum_role: Role | None = None,
        action_label: str = "",
        resolve_ref: bool = False,
    ) -> tuple[str, str]:
        project = self.resolve_project(project_id) if resolve_ref else self.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")
        role = self.get_member_role(project.id, user_id)
        if role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        if minimum_role is not None:
            ensure_minimum_role(role, minimum_role, action_label=action_label)
        return project.id, role

    def get_user_projects(self, user_id: str) -> list[ProjectEntity]:
        return [
            project
            for project in self.projects.values()
            if (project.id, user_id) in self.project_members
        ]

    def get_project_tasks(self, project_id: str) -> list[TaskEntity]:
        tasks = [t for t in self.tasks.values() if t.project_id == project_id]
        tasks.sort(key=lambda item: (item.column_index, item.position, item.created_at))
        return tasks

    def get_project_channels(self, project_id: str) -> list[ChannelEntity]:
        channels = [c for c in self.channels.values() if c.project_id == project_id]
        channels.sort(key=lambda item: (item.is_direct, item.name))
        return channels

    def get_channel_messages(self, channel_id: str) -> list[MessageEntity]:
        msgs = [m for m in self.messages.values() if m.channel_id == channel_id]
        msgs.sort(key=lambda item: item.created_at)
        return msgs

    def get_project_meetings(self, project_id: str) -> list[MeetingEntity]:
        meetings = [m for m in self.meetings.values() if m.project_id == project_id]
        meetings.sort(key=lambda item: (item.date, item.start_time))
        return meetings

    def get_meeting_attendees(self, meeting_id: str) -> list[MeetingAttendeeEntity]:
        return [
            att
            for (mid, _uid), att in self.meeting_attendees.items()
            if mid == meeting_id
        ]

    # Tính toán thống kê số lượng công việc hoàn thành, tổng số công việc và phần trăm tiến độ của một dự án
    def compute_project_task_metrics(self, project_id: str) -> dict[str, int]:
        project_tasks = [t for t in self.tasks.values() if t.project_id == project_id]
        total = len(project_tasks)
        if total == 0:
            return {"completed_tasks": 0, "total_tasks": 0, "progress": 0}
        completed = sum(
            1
            for t in project_tasks
            if t.is_completed or self.is_done_column(project_id, t.column_index)
        )
        progress = round((completed / total) * 100)
        return {
            "completed_tasks": completed,
            "total_tasks": total,
            "progress": progress,
        }

    # Chuyển đổi thực thể ProjectEntity sang cấu trúc tóm tắt kèm vai trò của người xem, chỉ số thành viên và tiến độ
    def serialize_project_summary(
        self,
        project: ProjectEntity,
        viewer_user_id: str | None = None,
    ) -> dict[str, Any]:
        members = self.get_project_members(project.id)
        member_count = max(len(members), 1)
        metrics = self.compute_project_task_metrics(project.id)
        extra_members = max(0, member_count - len(project.avatars)) if project.avatars else 0
        viewer_role = self.get_member_role(project.id, viewer_user_id) if viewer_user_id else None

        summary: dict[str, Any] = {
            "id": project.id,
            "workspaceId": project.workspace_id,
            "name": project.name,
            "code": project.code,
            "description": project.description,
            "memberCount": member_count,
            "status": project.status,
            "statusLabel": project.status_label,
            "tag": project.tag,
            "progress": metrics["progress"],
            "completedTasks": metrics["completed_tasks"],
            "totalTasks": metrics["total_tasks"],
            "channel": project.default_channel,
            "deadline": project.deadline,
            "accent": project.accent,
            "avatars": list(project.avatars),
            "archived": project.archived,
            "favorite": project.favorite,
        }
        # Chỉ trả mã mời khi người xem là thành viên dự án (hoặc gọi nội bộ không truyền viewer)
        if viewer_user_id is None or viewer_role is not None:
            summary["inviteCode"] = project.invite_code
        if viewer_role is not None:
            summary["currentUserRole"] = viewer_role
        if extra_members > 0:
            summary["extraMembers"] = extra_members
        return summary


_ACTIVE_STORE: DatabaseStore | None = None


# Lấy kho dữ liệu đang hoạt động (tự động nạp từ PostgreSQL/SQLite hoặc seed dữ liệu mẫu nếu CSDL trống)
def get_db_store() -> DatabaseStore:
    global _ACTIVE_STORE
    if _ACTIVE_STORE is None:
        from app.db.seed import seed_initial_data

        is_test_mode = os.environ.get("TEAMHUB_TEST_MODE") == "1"
        persistence = (
            None
            if is_test_mode
            else create_persistence_backend(get_settings().database_url)
        )
        store = DatabaseStore(persistence=persistence)
        loaded = persistence.load_into_store(store) if persistence is not None else False
        if not loaded:
            seed_initial_data(store)
            store.persist()
        _ACTIVE_STORE = store
    return _ACTIVE_STORE


# Khởi tạo lại kho dữ liệu về trạng thái mẫu ban đầu (phục vụ môi trường kiểm thử độc lập)
def reset_db_store(persistence: SQLPersistenceBackend | None = None) -> DatabaseStore:
    global _ACTIVE_STORE
    from app.db.seed import seed_initial_data

    _ACTIVE_STORE = DatabaseStore(persistence=persistence)
    seed_initial_data(_ACTIVE_STORE)
    _ACTIVE_STORE.persist()
    return _ACTIVE_STORE
