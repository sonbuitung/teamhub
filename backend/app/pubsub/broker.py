"""
Tác dụng của file: Cài đặt bộ trung gian thông điệp theo mô hình Xuất bản / Đăng ký (Publish/Subscribe Broker).
Hỗ trợ phân phối sự kiện thời gian thực qua Redis Pub/Sub (khi khả dụng) kèm cơ chế in-process,
cầu nối đẩy sự kiện sang WebSocket và chống trùng lặp thông báo bằng Idempotency Key.
"""

from __future__ import annotations

import json
import logging
import os
import uuid
from collections import defaultdict
from dataclasses import asdict, dataclass, field
from typing import Any, Callable

from app.core.config import get_settings
from app.db.session import utc_now_iso

logger = logging.getLogger("teamhub.pubsub")

SubscriberCallback = Callable[["EventMessage"], None]


@dataclass
class EventMessage:
    """Cấu trúc một thông điệp sự kiện được phát qua hệ thống Publish/Subscribe."""

    id: str
    topic: str
    project_id: str
    actor_id: str
    payload: dict[str, Any]
    idempotency_key: str
    published_at: str = field(default_factory=utc_now_iso)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class PubSubBroker:
    """
    Bộ trung gian Publish/Subscribe trung tâm của Backend TeamHub.
    - Cho phép đăng ký theo chủ đề cụ thể (`meeting.created`) hoặc ký tự đại diện (`meeting.*`, `*`).
    - Tự động xuất bản bản sao sự kiện lên Redis Pub/Sub khi Redis đang chạy.
    - Đảm bảo tính nhất quán và chống gửi trùng lặp (deduplication) qua tập `processed_keys`.
    """

    def __init__(self, enable_redis: bool = True) -> None:
        self._subscribers: dict[str, list[SubscriberCallback]] = defaultdict(list)
        self._processed_keys: set[str] = set()
        self.published_events: list[EventMessage] = []
        self._redis_client: Any = None
        self.redis_connected: bool = False
        if enable_redis and os.environ.get("TEAMHUB_TEST_MODE") != "1":
            self._init_redis()

    # Thử kết nối Redis theo REDIS_URL; nếu môi trường local chưa bật Redis sẽ tự động chạy in-process
    def _init_redis(self) -> None:
        redis_url = get_settings().redis_url.strip()
        if not redis_url or redis_url.startswith("memory://"):
            return
        try:
            import redis  # type: ignore[import-not-found]

            client = redis.Redis.from_url(
                redis_url,
                decode_responses=True,
                socket_connect_timeout=1,
                socket_timeout=1,
            )
            client.ping()
            self._redis_client = client
            self.redis_connected = True
            logger.info("Đã kết nối Redis Pub/Sub thành công (%s).", redis_url)
        except Exception as exc:
            logger.info("Redis chưa khả dụng (%s); sử dụng PubSubBroker in-process.", exc)
            self._redis_client = None
            self.redis_connected = False

    def subscribe(self, topic_pattern: str, callback: SubscriberCallback) -> None:
        if callback not in self._subscribers[topic_pattern]:
            self._subscribers[topic_pattern].append(callback)

    @staticmethod
    def _topic_matches(pattern: str, topic: str) -> bool:
        if pattern == "*" or pattern == topic:
            return True
        if pattern.endswith(".*"):
            prefix = pattern[:-2]
            return topic.startswith(f"{prefix}.")
        return False

    # Phát một sự kiện mới tới toàn bộ subscriber khớp chủ đề và đẩy sang Redis nếu đang kết nối
    def publish(
        self,
        topic: str,
        project_id: str,
        actor_id: str,
        payload: dict[str, Any],
        idempotency_key: str | None = None,
    ) -> EventMessage | None:
        dedup_key = idempotency_key or f"{topic}:{project_id}:{uuid.uuid4()}"
        if dedup_key in self._processed_keys:
            return None

        self._processed_keys.add(dedup_key)
        event = EventMessage(
            id=f"evt-{uuid.uuid4().hex[:12]}",
            topic=topic,
            project_id=project_id,
            actor_id=actor_id,
            payload=payload,
            idempotency_key=dedup_key,
        )
        self.published_events.append(event)

        if self._redis_client is not None:
            try:
                self._redis_client.publish(
                    f"teamhub:events:{topic}",
                    json.dumps(event.to_dict(), ensure_ascii=False),
                )
            except Exception as exc:
                logger.warning("Gửi sự kiện tới Redis thất bại: %s", exc)

        for pattern, callbacks in list(self._subscribers.items()):
            if self._topic_matches(pattern, topic):
                for callback in callbacks:
                    callback(event)

        return event


# Cầu nối lắng nghe mọi sự kiện Pub/Sub và đẩy ngay xuống phòng WebSocket của dự án tương ứng
def _attach_websocket_bridge(broker: PubSubBroker) -> None:
    from app.pubsub.websocket_manager import get_ws_manager

    def _forward_to_ws(event: EventMessage) -> None:
        ws_manager = get_ws_manager()
        ws_manager.broadcast_from_sync(
            event.project_id,
            {
                "event": event.topic,
                "projectId": event.project_id,
                "actorId": event.actor_id,
                "data": event.payload,
                "publishedAt": event.published_at,
            },
        )

    broker.subscribe("*", _forward_to_ws)


_ACTIVE_BROKER: PubSubBroker | None = None


def get_pubsub_broker() -> PubSubBroker:
    global _ACTIVE_BROKER
    if _ACTIVE_BROKER is None:
        _ACTIVE_BROKER = PubSubBroker(enable_redis=True)
        from app.pubsub.notification_worker import get_notification_worker

        get_notification_worker(_ACTIVE_BROKER)
        _attach_websocket_bridge(_ACTIVE_BROKER)
    return _ACTIVE_BROKER


def reset_pubsub_broker() -> PubSubBroker:
    global _ACTIVE_BROKER
    _ACTIVE_BROKER = PubSubBroker(enable_redis=False)
    from app.pubsub.notification_worker import reset_notification_worker

    reset_notification_worker(_ACTIVE_BROKER)
    _attach_websocket_bridge(_ACTIVE_BROKER)
    return _ACTIVE_BROKER
