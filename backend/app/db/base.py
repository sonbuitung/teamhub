"""
Tác dụng của file: Định nghĩa cấu trúc dữ liệu quan hệ (Entities) và câu lệnh DDL chuẩn PostgreSQL cho toàn bộ hệ thống TeamHub.
Bao gồm 12 bảng thực thể chính: Users, Workspaces, Projects, ProjectMembers, KanbanColumns, Tasks, TaskComments,
Channels, Messages, Meetings, MeetingAttendees và Notifications.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


# Lược đồ SQL khởi tạo cơ sở dữ liệu quan hệ PostgreSQL cho TeamHub
POSTGRESQL_SCHEMA_DDL = """
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    initials VARCHAR(8) NOT NULL,
    password_hash TEXT NOT NULL,
    system_role VARCHAR(32) NOT NULL DEFAULT 'member',
    avatar_index INTEGER NOT NULL DEFAULT 1,
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'vi',
    is_online BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspaces (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    cohort_tag VARCHAR(64) NOT NULL,
    owner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
    id VARCHAR(64) PRIMARY KEY,
    workspace_id VARCHAR(64) NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(10) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    status_label VARCHAR(64) NOT NULL DEFAULT 'Đang hoạt động',
    tag VARCHAR(60) NOT NULL DEFAULT 'HK2 - 2024',
    default_channel VARCHAR(64) NOT NULL DEFAULT '#general',
    deadline VARCHAR(64) NOT NULL DEFAULT 'Chưa đặt hạn chót',
    accent VARCHAR(16) NOT NULL DEFAULT 'amber',
    invite_code VARCHAR(32) UNIQUE NOT NULL,
    avatars JSONB NOT NULL DEFAULT '[]'::jsonb,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    favorite BOOLEAN NOT NULL DEFAULT FALSE,
    created_by VARCHAR(64) NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_members (
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL DEFAULT 'member',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS kanban_columns (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    key VARCHAR(32) NOT NULL,
    title VARCHAR(80) NOT NULL,
    accent_color VARCHAR(16) NOT NULL DEFAULT 'amber',
    wip_limit INTEGER
);

CREATE TABLE IF NOT EXISTS tasks (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    column_index INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL DEFAULT 0,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    priority VARCHAR(16) NOT NULL DEFAULT 'medium',
    assignee_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
    assignee_name VARCHAR(120) NOT NULL,
    deadline VARCHAR(32) NOT NULL,
    labels JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtasks JSONB NOT NULL DEFAULT '[]'::jsonb,
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
    activities JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_by VARCHAR(64) NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_comments (
    id VARCHAR(64) PRIMARY KEY,
    task_id VARCHAR(64) NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    author_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_name VARCHAR(120) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS channels (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(255) NOT NULL DEFAULT '',
    is_direct BOOLEAN NOT NULL DEFAULT FALSE,
    participant_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    channel_id VARCHAR(64) NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
    sender_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_name VARCHAR(120) NOT NULL,
    content TEXT NOT NULL,
    reply_to_id VARCHAR(64) REFERENCES messages(id) ON DELETE SET NULL,
    is_edited BOOLEAN NOT NULL DEFAULT FALSE,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    read_by JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meetings (
    id VARCHAR(64) PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    date VARCHAR(16) NOT NULL,
    start_time VARCHAR(8) NOT NULL,
    end_time VARCHAR(8) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'Họp Daily / Sprint',
    meet_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    meet_link VARCHAR(255) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    status VARCHAR(16) NOT NULL DEFAULT 'scheduled',
    organizer_id VARCHAR(64) NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS meeting_attendees (
    meeting_id VARCHAR(64) NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rsvp_status VARCHAR(16) NOT NULL DEFAULT 'pending',
    responded_at TIMESTAMPTZ,
    PRIMARY KEY (meeting_id, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    event_type VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    channel_delivery VARCHAR(32) NOT NULL DEFAULT 'in_app',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
"""


@dataclass
class UserEntity:
    """Thực thể Người dùng hệ thống."""

    id: str
    email: str
    full_name: str
    initials: str
    password_hash: str
    system_role: str = "member"
    avatar_index: int = 1
    preferred_language: str = "vi"
    is_online: bool = True
    created_at: str = "2026-02-01T08:00:00Z"

    def to_public_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data.pop("password_hash", None)
        return data


@dataclass
class WorkspaceEntity:
    """Thực thể Không gian làm việc (ví dụ: KTPM · Đại học HK2)."""

    id: str
    name: str
    cohort_tag: str
    owner_id: str
    created_at: str = "2026-02-01T08:00:00Z"


@dataclass
class ProjectEntity:
    """Thực thể Dự án nhóm trong một Workspace."""

    id: str
    workspace_id: str
    name: str
    code: str
    description: str
    status: str = "active"
    status_label: str = "Đang hoạt động"
    tag: str = "HK2 - 2024"
    default_channel: str = "#general"
    deadline: str = "Chưa đặt hạn chót"
    accent: str = "amber"
    invite_code: str = ""
    avatars: list[int] = field(default_factory=list)
    archived: bool = False
    favorite: bool = False
    created_by: str = "user-hoang-long"
    created_at: str = "2026-02-01T08:00:00Z"


@dataclass
class ProjectMemberEntity:
    """Thực thể Thành viên tham gia Dự án kèm vai trò (owner, admin, member)."""

    project_id: str
    user_id: str
    role: str = "member"
    joined_at: str = "2026-02-01T08:00:00Z"


@dataclass
class KanbanColumnEntity:
    """Thực thể Cột trạng thái trên bảng Kanban của Dự án."""

    id: str
    project_id: str
    position: int
    key: str
    title: str
    accent_color: str = "amber"
    wip_limit: int | None = None


@dataclass
class TaskEntity:
    """Thực thể Công việc (Task) hiển thị trên Kanban, Danh sách và Lịch."""

    id: str
    project_id: str
    column_index: int
    position: int
    title: str
    description: str = ""
    priority: str = "medium"
    assignee_id: str | None = None
    assignee_name: str = "Chưa phân công"
    deadline: str = "2025-05-28"
    labels: list[str] = field(default_factory=list)
    subtasks: list[dict[str, Any]] = field(default_factory=list)
    attachments: list[dict[str, Any]] = field(default_factory=list)
    activities: list[dict[str, Any]] = field(default_factory=list)
    is_completed: bool = False
    created_by: str = "user-hoang-long"
    created_at: str = "2026-05-18T09:00:00Z"
    updated_at: str = "2026-05-18T09:00:00Z"


@dataclass
class TaskCommentEntity:
    """Thực thể Bình luận trao đổi bên trong một Công việc."""

    id: str
    task_id: str
    author_id: str
    author_name: str
    content: str
    created_at: str = "2026-05-19T10:00:00Z"


@dataclass
class ChannelEntity:
    """Thực thể Kênh trao đổi tin nhắn hoặc hội thoại trực tiếp (DM) trong dự án."""

    id: str
    project_id: str
    name: str
    description: str = ""
    is_direct: bool = False
    participant_ids: list[str] = field(default_factory=list)
    created_at: str = "2026-02-01T08:00:00Z"


@dataclass
class MessageEntity:
    """Thực thể Tin nhắn trong kênh chat hoặc tin nhắn trực tiếp."""

    id: str
    project_id: str
    channel_id: str
    sender_id: str
    sender_name: str
    content: str
    reply_to_id: str | None = None
    is_edited: bool = False
    is_deleted: bool = False
    read_by: list[str] = field(default_factory=list)
    created_at: str = "2026-05-20T09:15:00Z"
    updated_at: str = "2026-05-20T09:15:00Z"


@dataclass
class MeetingEntity:
    """Thực thể Cuộc họp nhóm trên Lịch biểu."""

    id: str
    project_id: str
    title: str
    date: str
    start_time: str
    end_time: str
    category: str = "Họp Daily / Sprint"
    meet_enabled: bool = True
    meet_link: str = ""
    description: str = ""
    status: str = "scheduled"  # scheduled | cancelled
    organizer_id: str = "user-hoang-long"
    created_at: str = "2026-05-19T08:00:00Z"


@dataclass
class MeetingAttendeeEntity:
    """Thực thể Người được mời họp và trạng thái phản hồi (pending, accepted, declined)."""

    meeting_id: str
    user_id: str
    rsvp_status: str = "pending"
    responded_at: str | None = None


@dataclass
class NotificationEntity:
    """Thực thể Thông báo hệ thống được phát qua cơ chế Publish/Subscribe."""

    id: str
    user_id: str
    project_id: str
    event_type: str
    title: str
    body: str
    channel_delivery: str = "in_app"  # in_app | email
    is_read: bool = False
    metadata: dict[str, Any] = field(default_factory=dict)
    created_at: str = "2026-05-20T08:00:00Z"
