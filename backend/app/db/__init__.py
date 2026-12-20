"""
Tác dụng của file: Khởi tạo package `app.db` quản lý tầng dữ liệu của hệ thống Backend TeamHub.
Cung cấp các thực thể cơ sở dữ liệu (Models/Entities), lược đồ SQL PostgreSQL, kho lưu trữ (Repository/Store) và dữ liệu mẫu (Seed).
"""

from app.db.base import (
    POSTGRESQL_SCHEMA_DDL,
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
from app.db.session import DatabaseStore, get_db_store, reset_db_store

__all__ = [
    "POSTGRESQL_SCHEMA_DDL",
    "UserEntity",
    "WorkspaceEntity",
    "ProjectEntity",
    "ProjectMemberEntity",
    "KanbanColumnEntity",
    "TaskEntity",
    "TaskCommentEntity",
    "ChannelEntity",
    "MessageEntity",
    "MeetingEntity",
    "MeetingAttendeeEntity",
    "NotificationEntity",
    "DatabaseStore",
    "get_db_store",
    "reset_db_store",
]
