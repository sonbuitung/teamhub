"""
Tác dụng của file: Khởi tạo package `app.pubsub` phụ trách truyền thông thời gian thực và xử lý sự kiện nền.
Bao gồm bộ trung gian Publish/Subscribe (broker), trình quản lý kết nối WebSocket (websocket_manager)
và tiến trình xử lý nền gửi thông báo in-app & email đính kèm tệp lịch .ics (notification_worker).
"""

from app.pubsub.broker import EventMessage, PubSubBroker, get_pubsub_broker, reset_pubsub_broker
from app.pubsub.notification_worker import (
    EmailOutboxItem,
    NotificationWorker,
    generate_ics_calendar_content,
    get_notification_worker,
)
from app.pubsub.websocket_manager import WebSocketConnectionManager, get_ws_manager

__all__ = [
    "EventMessage",
    "PubSubBroker",
    "get_pubsub_broker",
    "reset_pubsub_broker",
    "WebSocketConnectionManager",
    "get_ws_manager",
    "EmailOutboxItem",
    "NotificationWorker",
    "generate_ics_calendar_content",
    "get_notification_worker",
]
