"""
Tác dụng của file: Quản lý các kết nối WebSocket thời gian thực theo từng phòng dự án (Project Room) và người dùng.
Hỗ trợ đồng bộ tức thời tin nhắn chat, trạng thái đang soạn tin (typing), thay đổi bảng Kanban, lịch họp và hiện diện trực tuyến.
"""

from __future__ import annotations

import asyncio
import logging
from collections import defaultdict
from typing import Any

from app.core.framework import WebSocket
from app.db.session import get_db_store

logger = logging.getLogger("teamhub.websocket")


class WebSocketConnectionManager:
    """
    Quản lý danh sách kết nối WebSocket đang hoạt động theo từng `project_id` và `user_id`.
    Tự động cập nhật trạng thái trực tuyến (online presence) và hỗ trợ phát sự kiện từ luồng đồng bộ (REST API).
    """

    def __init__(self) -> None:
        self._project_connections: dict[str, list[tuple[str, WebSocket]]] = defaultdict(list)
        self.broadcast_history: list[dict[str, Any]] = []
        self._event_loop: asyncio.AbstractEventLoop | None = None

    def set_event_loop(self, loop: asyncio.AbstractEventLoop | None) -> None:
        self._event_loop = loop

    async def connect(self, project_id: str, user_id: str, websocket: WebSocket) -> None:
        try:
            self._event_loop = asyncio.get_running_loop()
        except RuntimeError:
            pass
        await websocket.accept()
        self._project_connections[project_id].append((user_id, websocket))
        store = get_db_store()
        if user_id in store.users:
            store.users[user_id].is_online = True
        await self.broadcast_to_project(
            project_id,
            {
                "event": "presence.updated",
                "data": {"projectId": project_id, "onlineUserIds": self.get_online_users(project_id)},
            },
        )

    def disconnect(self, project_id: str, user_id: str, websocket: WebSocket) -> None:
        connections = self._project_connections.get(project_id, [])
        self._project_connections[project_id] = [
            (uid, ws) for uid, ws in connections if ws is not websocket
        ]
        still_connected = any(
            uid == user_id
            for room_conns in self._project_connections.values()
            for uid, _ws in room_conns
        )
        store = get_db_store()
        if not still_connected and user_id in store.users:
            store.users[user_id].is_online = False
        self.broadcast_from_sync(
            project_id,
            {
                "event": "presence.updated",
                "data": {"projectId": project_id, "onlineUserIds": self.get_online_users(project_id)},
            },
        )

    def get_online_users(self, project_id: str) -> list[str]:
        active_ids = {uid for uid, _ws in self._project_connections.get(project_id, [])}
        store = get_db_store()
        for member in store.get_project_members(project_id):
            user = store.users.get(member.user_id)
            if user and user.is_online:
                active_ids.add(user.id)
        return sorted(active_ids)

    # Phát thông điệp JSON tức thời tới toàn bộ các kết nối WebSocket trong cùng một dự án
    async def broadcast_to_project(self, project_id: str, message: dict[str, Any]) -> int:
        self.broadcast_history.append({"project_id": project_id, "message": message})
        delivered = 0
        dead_sockets: list[WebSocket] = []
        for _uid, ws in list(self._project_connections.get(project_id, [])):
            try:
                await ws.send_json(message)
                delivered += 1
            except Exception:
                dead_sockets.append(ws)
        if dead_sockets:
            self._project_connections[project_id] = [
                (uid, ws)
                for uid, ws in self._project_connections.get(project_id, [])
                if ws not in dead_sockets
            ]
        return delivered

    # Cho phép các endpoint REST đồng bộ đẩy sự kiện thời gian thực qua WebSocket an toàn luồng
    def broadcast_from_sync(self, project_id: str, message: dict[str, Any]) -> None:
        if not self._project_connections.get(project_id):
            self.broadcast_history.append({"project_id": project_id, "message": message})
            return
        loop = self._event_loop
        if loop is not None and loop.is_running():
            try:
                asyncio.run_coroutine_threadsafe(
                    self.broadcast_to_project(project_id, message),
                    loop,
                )
            except Exception as exc:
                logger.debug("Không thể đẩy sự kiện WebSocket từ luồng đồng bộ: %s", exc)
        else:
            self.broadcast_history.append({"project_id": project_id, "message": message})


_WS_MANAGER: WebSocketConnectionManager | None = None


def get_ws_manager() -> WebSocketConnectionManager:
    global _WS_MANAGER
    if _WS_MANAGER is None:
        _WS_MANAGER = WebSocketConnectionManager()
    return _WS_MANAGER
