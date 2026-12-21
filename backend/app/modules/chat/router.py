"""
Tác dụng của file: Khai báo các REST API & WebSocket Endpoint cho phân hệ Chat (`/api/v1/projects/{project_id}/chat`).
Hỗ trợ danh sách kênh, gửi/sửa/xóa/trả lời tin nhắn, đánh dấu đã đọc, trạng thái đang gõ và kết nối WebSocket.
"""

from __future__ import annotations

from typing import Any

from app.core.exceptions import AuthenticationError, PermissionDeniedError
from app.core.framework import (
    APIRouter,
    Depends,
    WebSocket,
    WebSocketDisconnect,
)
from app.db.base import UserEntity
from app.db.session import get_db_store
from app.modules.auth_users.router import get_current_user
from app.modules.auth_users.service import get_auth_user_service
from app.modules.chat.service import get_chat_service
from app.pubsub.websocket_manager import get_ws_manager

router = APIRouter(tags=["Chat & Realtime Messaging"])


@router.get(
    "/projects/{project_id}/chat/channels",
    summary="Lấy danh sách kênh chat của dự án kèm số tin chưa đọc và danh sách thành viên trực tuyến",
)
def list_channels_endpoint(
    project_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.list_channels(project_id, current_user.id)


@router.post(
    "/projects/{project_id}/chat/channels",
    status_code=201,
    summary="Tạo kênh chat mới hoặc cuộc trò chuyện trực tiếp (DM)",
)
def create_channel_endpoint(
    project_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.create_channel(project_id, payload, actor_id=current_user.id)


@router.get(
    "/projects/{project_id}/chat/channels/{channel_ref}/messages",
    summary="Lấy lịch sử tin nhắn và trạng thái đang soạn tin của một kênh",
)
def list_messages_endpoint(
    project_id: str,
    channel_ref: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.list_messages(project_id, channel_ref, current_user.id)


@router.post(
    "/projects/{project_id}/chat/channels/{channel_ref}/messages",
    status_code=201,
    summary="Gửi tin nhắn mới hoặc trả lời tin nhắn trong kênh chat",
)
def send_message_endpoint(
    project_id: str,
    channel_ref: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.send_message(
        project_id,
        channel_ref,
        current_user.id,
        current_user.full_name,
        payload,
    )


@router.patch(
    "/projects/{project_id}/chat/messages/{message_id}",
    summary="Chỉnh sửa nội dung tin nhắn đã gửi",
)
def edit_message_endpoint(
    project_id: str,
    message_id: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.edit_message(project_id, message_id, current_user.id, payload)


@router.delete(
    "/projects/{project_id}/chat/messages/{message_id}",
    summary="Thu hồi / xóa một tin nhắn đã gửi",
)
def delete_message_endpoint(
    project_id: str,
    message_id: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.delete_message(project_id, message_id, current_user.id)


@router.post(
    "/projects/{project_id}/chat/channels/{channel_ref}/read",
    summary="Đánh dấu toàn bộ tin nhắn trong kênh là đã đọc đối với người dùng hiện tại",
)
def mark_channel_read_endpoint(
    project_id: str,
    channel_ref: str,
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.mark_channel_read(project_id, channel_ref, current_user.id)


@router.post(
    "/projects/{project_id}/chat/channels/{channel_ref}/typing",
    summary="Cập nhật trạng thái đang soạn tin nhắn (Typing Indicator) trong kênh",
)
def set_typing_status_endpoint(
    project_id: str,
    channel_ref: str,
    payload: dict[str, Any],
    current_user: UserEntity = Depends(get_current_user),
) -> dict[str, Any]:
    service = get_chat_service()
    return service.set_typing_status(project_id, channel_ref, current_user.id, payload)


@router.websocket("/ws/projects/{project_id}/chat")
async def project_chat_websocket_endpoint(
    websocket: WebSocket,
    project_id: str,
    token: str = "",
) -> None:
    """Kênh WebSocket hai chiều yêu cầu JWT hợp lệ và tư cách thành viên dự án trước khi kết nối."""
    auth_service = get_auth_user_service()
    try:
        user_obj = auth_service.resolve_user_from_token(token)
    except AuthenticationError:
        await websocket.close(code=4401)
        return

    store = get_db_store()
    if store.get_member_role(project_id, user_obj.id) is None:
        await websocket.close(code=4403)
        return

    resolved_user_id = user_obj.id
    resolved_name = user_obj.full_name

    ws_manager = get_ws_manager()
    service = get_chat_service()
    await ws_manager.connect(project_id, resolved_user_id, websocket)
    try:
        while True:
            packet = await websocket.receive_json()
            action = str(packet.get("action", "message"))
            channel_ref = str(packet.get("channelId", "general"))

            try:
                if action == "ping":
                    await websocket.send_json({"event": "pong"})
                elif action == "typing":
                    service.set_typing_status(
                        project_id,
                        channel_ref,
                        resolved_user_id,
                        {"isTyping": bool(packet.get("isTyping", True))},
                    )
                elif action == "message":
                    service.send_message(
                        project_id,
                        channel_ref,
                        resolved_user_id,
                        resolved_name,
                        {"content": str(packet.get("content", "")), "replyToId": packet.get("replyToId")},
                    )
            except PermissionDeniedError as exc:
                await websocket.send_json({"event": "error", "message": exc.message})
    except WebSocketDisconnect:
        ws_manager.disconnect(project_id, resolved_user_id, websocket)
