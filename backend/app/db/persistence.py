"""
Tác dụng của file: Tầng lưu trữ SQLAlchemy Core cho 12 bảng dữ liệu quan hệ của TeamHub.
Hỗ trợ chạy bền vững trên PostgreSQL (production/Docker) và tự động dự phòng sang SQLite cục bộ
khi chạy phát triển mà không cần bật Docker, đồng thời giữ tương thích hoàn toàn với DatabaseStore.
"""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import TYPE_CHECKING, Any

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

if TYPE_CHECKING:
    from app.db.session import DatabaseStore

logger = logging.getLogger("teamhub.persistence")

try:
    from sqlalchemy import (  # type: ignore[import-not-found]
        JSON,
        Boolean,
        Column,
        Integer,
        MetaData,
        String,
        Table,
        Text,
        create_engine,
        delete,
        inspect as sa_inspect,
        select,
        text,
    )

    SQLALCHEMY_AVAILABLE = True
except ModuleNotFoundError:
    SQLALCHEMY_AVAILABLE = False


# Khai báo 12 bảng chuẩn quan hệ tương ứng với POSTGRESQL_SCHEMA_DDL trong app/db/base.py
def _build_metadata() -> Any:
    metadata = MetaData()

    Table(
        "users",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("email", String(255), unique=True, nullable=False),
        Column("full_name", String(120), nullable=False),
        Column("initials", String(8), nullable=False),
        Column("password_hash", Text, nullable=False),
        Column("system_role", String(32), nullable=False, default="member"),
        Column("avatar_index", Integer, nullable=False, default=1),
        Column("preferred_language", String(8), nullable=False, default="vi"),
        Column("is_online", Boolean, nullable=False, default=False),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "workspaces",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("name", String(150), nullable=False),
        Column("cohort_tag", String(64), nullable=False),
        Column("owner_id", String(64), nullable=False),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "projects",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("workspace_id", String(64), nullable=False),
        Column("name", String(100), nullable=False),
        Column("code", String(10), nullable=False),
        Column("description", String(500), nullable=False, default=""),
        Column("status", String(16), nullable=False, default="active"),
        Column("status_label", String(64), nullable=False, default="Đang hoạt động"),
        Column("tag", String(60), nullable=False, default="HK2 - 2024"),
        Column("default_channel", String(64), nullable=False, default="#general"),
        Column("deadline", String(64), nullable=False, default="Chưa đặt hạn chót"),
        Column("accent", String(16), nullable=False, default="amber"),
        Column("invite_code", String(32), unique=True, nullable=False),
        Column("avatars", JSON, nullable=False, default=list),
        Column("archived", Boolean, nullable=False, default=False),
        Column("favorite", Boolean, nullable=False, default=False),
        Column("created_by", String(64), nullable=False),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "project_members",
        metadata,
        Column("project_id", String(64), primary_key=True),
        Column("user_id", String(64), primary_key=True),
        Column("role", String(16), nullable=False, default="member"),
        Column("joined_at", String(64), nullable=False),
    )

    Table(
        "kanban_columns",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("project_id", String(64), nullable=False),
        Column("position", Integer, nullable=False),
        Column("key", String(32), nullable=False),
        Column("title", String(80), nullable=False),
        Column("accent_color", String(16), nullable=False, default="amber"),
        Column("wip_limit", Integer, nullable=True),
    )

    Table(
        "tasks",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("project_id", String(64), nullable=False),
        Column("column_index", Integer, nullable=False, default=0),
        Column("position", Integer, nullable=False, default=0),
        Column("title", String(200), nullable=False),
        Column("description", Text, nullable=False, default=""),
        Column("priority", String(16), nullable=False, default="medium"),
        Column("assignee_id", String(64), nullable=True),
        Column("assignee_name", String(120), nullable=False),
        Column("deadline", String(32), nullable=False),
        Column("labels", JSON, nullable=False, default=list),
        Column("subtasks", JSON, nullable=False, default=list),
        Column("attachments", JSON, nullable=False, default=list),
        Column("activities", JSON, nullable=False, default=list),
        Column("is_completed", Boolean, nullable=False, default=False),
        Column("created_by", String(64), nullable=False),
        Column("created_at", String(64), nullable=False),
        Column("updated_at", String(64), nullable=False),
    )

    Table(
        "task_comments",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("task_id", String(64), nullable=False),
        Column("author_id", String(64), nullable=False),
        Column("author_name", String(120), nullable=False),
        Column("content", Text, nullable=False),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "channels",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("project_id", String(64), nullable=False),
        Column("name", String(80), nullable=False),
        Column("description", String(255), nullable=False, default=""),
        Column("is_direct", Boolean, nullable=False, default=False),
        Column("participant_ids", JSON, nullable=False, default=list),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "messages",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("project_id", String(64), nullable=False),
        Column("channel_id", String(64), nullable=False),
        Column("sender_id", String(64), nullable=False),
        Column("sender_name", String(120), nullable=False),
        Column("content", Text, nullable=False),
        Column("reply_to_id", String(64), nullable=True),
        Column("is_edited", Boolean, nullable=False, default=False),
        Column("is_deleted", Boolean, nullable=False, default=False),
        Column("read_by", JSON, nullable=False, default=list),
        Column("created_at", String(64), nullable=False),
        Column("updated_at", String(64), nullable=False),
    )

    Table(
        "meetings",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("project_id", String(64), nullable=False),
        Column("title", String(200), nullable=False),
        Column("date", String(16), nullable=False),
        Column("start_time", String(8), nullable=False),
        Column("end_time", String(8), nullable=False),
        Column("category", String(64), nullable=False, default="Họp Daily / Sprint"),
        Column("meet_enabled", Boolean, nullable=False, default=True),
        Column("meet_link", String(255), nullable=False, default=""),
        Column("description", Text, nullable=False, default=""),
        Column("status", String(16), nullable=False, default="scheduled"),
        Column("organizer_id", String(64), nullable=False),
        Column("created_at", String(64), nullable=False),
    )

    Table(
        "meeting_attendees",
        metadata,
        Column("meeting_id", String(64), primary_key=True),
        Column("user_id", String(64), primary_key=True),
        Column("rsvp_status", String(16), nullable=False, default="pending"),
        Column("responded_at", String(64), nullable=True),
    )

    Table(
        "notifications",
        metadata,
        Column("id", String(64), primary_key=True),
        Column("user_id", String(64), nullable=False),
        Column("project_id", String(64), nullable=False),
        Column("event_type", String(64), nullable=False),
        Column("title", String(200), nullable=False),
        Column("body", Text, nullable=False),
        Column("channel_delivery", String(32), nullable=False, default="in_app"),
        Column("is_read", Boolean, nullable=False, default=False),
        Column("metadata", JSON, nullable=False, default=dict),
        Column("created_at", String(64), nullable=False),
    )

    return metadata


class SQLPersistenceBackend:
    """
    Bộ đồng bộ dữ liệu hai chiều giữa DatabaseStore và CSDL quan hệ (PostgreSQL hoặc SQLite).
    Mọi thao tác ghi được bọc trong transaction đơn nhất và khóa luồng để đảm bảo tính toàn vẹn.
    """

    def __init__(self, database_url: str, engine_label: str) -> None:
        self.database_url = database_url
        self.engine_label = engine_label
        self._lock = threading.Lock()
        self.metadata = _build_metadata()
        connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
        self.engine = create_engine(database_url, future=True, pool_pre_ping=True, connect_args=connect_args)
        self.metadata.create_all(self.engine)
        self._ensure_schema_columns()

    # Bổ sung tự động các cột mở rộng (wip_limit, subtasks, attachments, activities) cho CSDL SQLite/PostgreSQL đã tạo trước đó
    def _ensure_schema_columns(self) -> None:
        inspector = sa_inspect(self.engine)
        json_type = "JSONB" if self.engine_label == "postgresql" else "TEXT"
        migrations = [
            ("kanban_columns", "wip_limit", "INTEGER"),
            ("tasks", "subtasks", f"{json_type} NOT NULL DEFAULT '[]'"),
            ("tasks", "attachments", f"{json_type} NOT NULL DEFAULT '[]'"),
            ("tasks", "activities", f"{json_type} NOT NULL DEFAULT '[]'"),
        ]
        with self.engine.begin() as conn:
            for table_name, col_name, col_ddl in migrations:
                existing = {c["name"] for c in inspector.get_columns(table_name)}
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_ddl}"))

    # Kiểm tra CSDL đã có dữ liệu hay chưa, nếu có thì nạp toàn bộ 12 bảng vào DatabaseStore
    def load_into_store(self, store: DatabaseStore) -> bool:
        tables = self.metadata.tables
        with self.engine.connect() as conn:
            user_rows = conn.execute(select(tables["users"])).mappings().all()
            if not user_rows:
                return False

            for row in user_rows:
                store.save_user(
                    UserEntity(
                        id=row["id"],
                        email=row["email"],
                        full_name=row["full_name"],
                        initials=row["initials"],
                        password_hash=row["password_hash"],
                        system_role=row["system_role"],
                        avatar_index=int(row["avatar_index"]),
                        preferred_language=row["preferred_language"],
                        is_online=bool(row["is_online"]),
                        created_at=row["created_at"],
                    )
                )

            for row in conn.execute(select(tables["workspaces"])).mappings().all():
                store.workspaces[row["id"]] = WorkspaceEntity(
                    id=row["id"],
                    name=row["name"],
                    cohort_tag=row["cohort_tag"],
                    owner_id=row["owner_id"],
                    created_at=row["created_at"],
                )

            for row in conn.execute(select(tables["projects"])).mappings().all():
                store.projects[row["id"]] = ProjectEntity(
                    id=row["id"],
                    workspace_id=row["workspace_id"],
                    name=row["name"],
                    code=row["code"],
                    description=row["description"],
                    status=row["status"],
                    status_label=row["status_label"],
                    tag=row["tag"],
                    default_channel=row["default_channel"],
                    deadline=row["deadline"],
                    accent=row["accent"],
                    invite_code=row["invite_code"],
                    avatars=list(row["avatars"] or []),
                    archived=bool(row["archived"]),
                    favorite=bool(row["favorite"]),
                    created_by=row["created_by"],
                    created_at=row["created_at"],
                )

            for row in conn.execute(select(tables["project_members"])).mappings().all():
                store.project_members[(row["project_id"], row["user_id"])] = ProjectMemberEntity(
                    project_id=row["project_id"],
                    user_id=row["user_id"],
                    role=row["role"],
                    joined_at=row["joined_at"],
                )

            for row in conn.execute(select(tables["kanban_columns"])).mappings().all():
                store.kanban_columns.setdefault(row["project_id"], []).append(
                    KanbanColumnEntity(
                        id=row["id"],
                        project_id=row["project_id"],
                        position=int(row["position"]),
                        key=row["key"],
                        title=row["title"],
                        accent_color=row["accent_color"],
                        wip_limit=int(row["wip_limit"]) if row.get("wip_limit") is not None else None,
                    )
                )
            for cols in store.kanban_columns.values():
                cols.sort(key=lambda c: c.position)

            for row in conn.execute(select(tables["tasks"])).mappings().all():
                store.tasks[row["id"]] = TaskEntity(
                    id=row["id"],
                    project_id=row["project_id"],
                    column_index=int(row["column_index"]),
                    position=int(row["position"]),
                    title=row["title"],
                    description=row["description"],
                    priority=row["priority"],
                    assignee_id=row["assignee_id"],
                    assignee_name=row["assignee_name"],
                    deadline=row["deadline"],
                    labels=list(row["labels"] or []),
                    subtasks=list(row.get("subtasks") or []),
                    attachments=list(row.get("attachments") or []),
                    activities=list(row.get("activities") or []),
                    is_completed=bool(row["is_completed"]),
                    created_by=row["created_by"],
                    created_at=row["created_at"],
                    updated_at=row["updated_at"],
                )

            for row in conn.execute(select(tables["task_comments"])).mappings().all():
                store.task_comments.setdefault(row["task_id"], []).append(
                    TaskCommentEntity(
                        id=row["id"],
                        task_id=row["task_id"],
                        author_id=row["author_id"],
                        author_name=row["author_name"],
                        content=row["content"],
                        created_at=row["created_at"],
                    )
                )

            for row in conn.execute(select(tables["channels"])).mappings().all():
                store.channels[row["id"]] = ChannelEntity(
                    id=row["id"],
                    project_id=row["project_id"],
                    name=row["name"],
                    description=row["description"],
                    is_direct=bool(row["is_direct"]),
                    participant_ids=list(row["participant_ids"] or []),
                    created_at=row["created_at"],
                )

            for row in conn.execute(select(tables["messages"])).mappings().all():
                store.messages[row["id"]] = MessageEntity(
                    id=row["id"],
                    project_id=row["project_id"],
                    channel_id=row["channel_id"],
                    sender_id=row["sender_id"],
                    sender_name=row["sender_name"],
                    content=row["content"],
                    reply_to_id=row["reply_to_id"],
                    is_edited=bool(row["is_edited"]),
                    is_deleted=bool(row["is_deleted"]),
                    read_by=list(row["read_by"] or []),
                    created_at=row["created_at"],
                    updated_at=row["updated_at"],
                )

            for row in conn.execute(select(tables["meetings"])).mappings().all():
                store.meetings[row["id"]] = MeetingEntity(
                    id=row["id"],
                    project_id=row["project_id"],
                    title=row["title"],
                    date=row["date"],
                    start_time=row["start_time"],
                    end_time=row["end_time"],
                    category=row["category"],
                    meet_enabled=bool(row["meet_enabled"]),
                    meet_link=row["meet_link"],
                    description=row["description"],
                    status=row["status"],
                    organizer_id=row["organizer_id"],
                    created_at=row["created_at"],
                )

            for row in conn.execute(select(tables["meeting_attendees"])).mappings().all():
                store.meeting_attendees[(row["meeting_id"], row["user_id"])] = MeetingAttendeeEntity(
                    meeting_id=row["meeting_id"],
                    user_id=row["user_id"],
                    rsvp_status=row["rsvp_status"],
                    responded_at=row["responded_at"],
                )

            for row in conn.execute(select(tables["notifications"])).mappings().all():
                store.notifications[row["id"]] = NotificationEntity(
                    id=row["id"],
                    user_id=row["user_id"],
                    project_id=row["project_id"],
                    event_type=row["event_type"],
                    title=row["title"],
                    body=row["body"],
                    channel_delivery=row["channel_delivery"],
                    is_read=bool(row["is_read"]),
                    metadata=dict(row["metadata"] or {}),
                    created_at=row["created_at"],
                )

            return True

    # Lưu toàn bộ trạng thái hiện tại của DatabaseStore xuống CSDL trong một giao dịch nguyên tử
    def save_store(self, store: DatabaseStore) -> None:
        tables = self.metadata.tables
        ordered_delete = [
            "notifications",
            "meeting_attendees",
            "meetings",
            "messages",
            "channels",
            "task_comments",
            "tasks",
            "kanban_columns",
            "project_members",
            "projects",
            "workspaces",
            "users",
        ]
        with self._lock:
            with self.engine.begin() as conn:
                for table_name in ordered_delete:
                    conn.execute(delete(tables[table_name]))

                if store.users:
                    conn.execute(
                        tables["users"].insert(),
                        [
                            {
                                "id": u.id,
                                "email": u.email,
                                "full_name": u.full_name,
                                "initials": u.initials,
                                "password_hash": u.password_hash,
                                "system_role": u.system_role,
                                "avatar_index": u.avatar_index,
                                "preferred_language": u.preferred_language,
                                "is_online": u.is_online,
                                "created_at": u.created_at,
                            }
                            for u in store.users.values()
                        ],
                    )
                if store.workspaces:
                    conn.execute(
                        tables["workspaces"].insert(),
                        [
                            {
                                "id": w.id,
                                "name": w.name,
                                "cohort_tag": w.cohort_tag,
                                "owner_id": w.owner_id,
                                "created_at": w.created_at,
                            }
                            for w in store.workspaces.values()
                        ],
                    )
                if store.projects:
                    conn.execute(
                        tables["projects"].insert(),
                        [
                            {
                                "id": p.id,
                                "workspace_id": p.workspace_id,
                                "name": p.name,
                                "code": p.code,
                                "description": p.description,
                                "status": p.status,
                                "status_label": p.status_label,
                                "tag": p.tag,
                                "default_channel": p.default_channel,
                                "deadline": p.deadline,
                                "accent": p.accent,
                                "invite_code": p.invite_code,
                                "avatars": list(p.avatars),
                                "archived": p.archived,
                                "favorite": p.favorite,
                                "created_by": p.created_by,
                                "created_at": p.created_at,
                            }
                            for p in store.projects.values()
                        ],
                    )
                if store.project_members:
                    conn.execute(
                        tables["project_members"].insert(),
                        [
                            {
                                "project_id": m.project_id,
                                "user_id": m.user_id,
                                "role": m.role,
                                "joined_at": m.joined_at,
                            }
                            for m in store.project_members.values()
                        ],
                    )
                all_cols = [c for cols in store.kanban_columns.values() for c in cols]
                if all_cols:
                    conn.execute(
                        tables["kanban_columns"].insert(),
                        [
                            {
                                "id": c.id,
                                "project_id": c.project_id,
                                "position": c.position,
                                "key": c.key,
                                "title": c.title,
                                "accent_color": c.accent_color,
                                "wip_limit": c.wip_limit,
                            }
                            for c in all_cols
                        ],
                    )
                if store.tasks:
                    conn.execute(
                        tables["tasks"].insert(),
                        [
                            {
                                "id": t.id,
                                "project_id": t.project_id,
                                "column_index": t.column_index,
                                "position": t.position,
                                "title": t.title,
                                "description": t.description,
                                "priority": t.priority,
                                "assignee_id": t.assignee_id,
                                "assignee_name": t.assignee_name,
                                "deadline": t.deadline,
                                "labels": list(t.labels),
                                "subtasks": list(t.subtasks),
                                "attachments": list(t.attachments),
                                "activities": list(t.activities),
                                "is_completed": t.is_completed,
                                "created_by": t.created_by,
                                "created_at": t.created_at,
                                "updated_at": t.updated_at,
                            }
                            for t in store.tasks.values()
                        ],
                    )
                all_comments = [c for clist in store.task_comments.values() for c in clist]
                if all_comments:
                    conn.execute(
                        tables["task_comments"].insert(),
                        [
                            {
                                "id": c.id,
                                "task_id": c.task_id,
                                "author_id": c.author_id,
                                "author_name": c.author_name,
                                "content": c.content,
                                "created_at": c.created_at,
                            }
                            for c in all_comments
                        ],
                    )
                if store.channels:
                    conn.execute(
                        tables["channels"].insert(),
                        [
                            {
                                "id": ch.id,
                                "project_id": ch.project_id,
                                "name": ch.name,
                                "description": ch.description,
                                "is_direct": ch.is_direct,
                                "participant_ids": list(ch.participant_ids),
                                "created_at": ch.created_at,
                            }
                            for ch in store.channels.values()
                        ],
                    )
                if store.messages:
                    conn.execute(
                        tables["messages"].insert(),
                        [
                            {
                                "id": m.id,
                                "project_id": m.project_id,
                                "channel_id": m.channel_id,
                                "sender_id": m.sender_id,
                                "sender_name": m.sender_name,
                                "content": m.content,
                                "reply_to_id": m.reply_to_id,
                                "is_edited": m.is_edited,
                                "is_deleted": m.is_deleted,
                                "read_by": list(m.read_by),
                                "created_at": m.created_at,
                                "updated_at": m.updated_at,
                            }
                            for m in store.messages.values()
                        ],
                    )
                if store.meetings:
                    conn.execute(
                        tables["meetings"].insert(),
                        [
                            {
                                "id": mt.id,
                                "project_id": mt.project_id,
                                "title": mt.title,
                                "date": mt.date,
                                "start_time": mt.start_time,
                                "end_time": mt.end_time,
                                "category": mt.category,
                                "meet_enabled": mt.meet_enabled,
                                "meet_link": mt.meet_link,
                                "description": mt.description,
                                "status": mt.status,
                                "organizer_id": mt.organizer_id,
                                "created_at": mt.created_at,
                            }
                            for mt in store.meetings.values()
                        ],
                    )
                if store.meeting_attendees:
                    conn.execute(
                        tables["meeting_attendees"].insert(),
                        [
                            {
                                "meeting_id": att.meeting_id,
                                "user_id": att.user_id,
                                "rsvp_status": att.rsvp_status,
                                "responded_at": att.responded_at,
                            }
                            for att in store.meeting_attendees.values()
                        ],
                    )
                if store.notifications:
                    conn.execute(
                        tables["notifications"].insert(),
                        [
                            {
                                "id": n.id,
                                "user_id": n.user_id,
                                "project_id": n.project_id,
                                "event_type": n.event_type,
                                "title": n.title,
                                "body": n.body,
                                "channel_delivery": n.channel_delivery,
                                "is_read": n.is_read,
                                "metadata": dict(n.metadata),
                                "created_at": n.created_at,
                            }
                            for n in store.notifications.values()
                        ],
                    )


# Khởi tạo tầng lưu trữ SQL phù hợp: ưu tiên PostgreSQL theo DATABASE_URL, dự phòng SQLite cục bộ khi dev
def create_persistence_backend(database_url: str) -> SQLPersistenceBackend | None:
    if not SQLALCHEMY_AVAILABLE:
        return None
    cleaned = database_url.strip()
    if not cleaned or cleaned.startswith("memory://"):
        return None

    # Thử kết nối trực tiếp PostgreSQL / URL đã cấu hình
    try:
        connect_args = {"connect_timeout": 2} if cleaned.startswith("postgresql") else {}
        test_engine = create_engine(cleaned, future=True, connect_args=connect_args)
        with test_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        test_engine.dispose()
        label = "postgresql" if cleaned.startswith("postgresql") else "sqlite"
        logger.info("Đã kết nối CSDL %s thành công.", label)
        return SQLPersistenceBackend(cleaned, engine_label=label)
    except Exception as exc:
        logger.warning("Không thể kết nối tới %s (%s); chuyển sang SQLite cục bộ.", cleaned, exc)

    # Dự phòng sang SQLite bền vững trong thư mục backend khi chạy local không bật Docker Postgres
    backend_root = Path(__file__).resolve().parents[2]
    sqlite_path = backend_root / "teamhub_local.sqlite3"
    sqlite_url = f"sqlite:///{sqlite_path}"
    try:
        return SQLPersistenceBackend(sqlite_url, engine_label="sqlite")
    except Exception as exc:
        logger.warning("Không thể khởi tạo SQLite cục bộ (%s); chạy bộ nhớ tạm.", exc)
        return None
