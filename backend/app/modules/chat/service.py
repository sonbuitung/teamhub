"""
Tác dụng của file: Xử lý toàn bộ logic nghiệp vụ của phân hệ Chat nhóm & Tin nhắn trực tiếp (ChatService).
Hỗ trợ tạo kênh/DM, gửi/sửa/xóa/trả lời tin nhắn, đếm số tin chưa đọc theo từng thành viên,
hiển thị trạng thái đang soạn tin (typing indicator), trạng thái trực tuyến và phát sự kiện thời gian thực.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.core.exceptions import NotFoundError, PermissionDeniedError, ValidationError
from app.db.base import ChannelEntity, MessageEntity
from app.db.session import DatabaseStore, get_db_store, utc_now_iso
from app.modules.chat.schemas import (
    CreateChannelRequest,
    EditMessageRequest,
    SendMessageRequest,
    TypingStateRequest,
)
from app.pubsub.broker import PubSubBroker, get_pubsub_broker
from app.pubsub.websocket_manager import get_ws_manager


class ChatService:
    """Dịch vụ nghiệp vụ quản lý kênh chat, lịch sử tin nhắn, trạng thái đọc và đang soạn tin."""

    def __init__(
        self,
        store: DatabaseStore | None = None,
        broker: PubSubBroker | None = None,
    ) -> None:
        self.store = store or get_db_store()
        self.broker = broker or get_pubsub_broker()

    def _resolve_channel(self, project_id: str, channel_ref: str, actor_id: str) -> ChannelEntity:
        self.store.require_project_member(project_id, actor_id)
        channel: ChannelEntity | None = None
        if channel_ref in self.store.channels:
            candidate = self.store.channels[channel_ref]
            if candidate.project_id == project_id:
                channel = candidate

        if channel is None:
            clean_name = channel_ref.strip().lstrip("#").lower()
            for candidate in self.store.get_project_channels(project_id):
                if candidate.name.lower() == clean_name:
                    channel = candidate
                    break

        if channel is None:
            raise NotFoundError(f"Không tìm thấy kênh chat '{channel_ref}' trong dự án '{project_id}'.")

        if channel.is_direct and channel.participant_ids and actor_id not in channel.participant_ids:
            raise PermissionDeniedError("Bạn không có quyền truy cập hội thoại trực tiếp này.")
        return channel

    def serialize_message(self, msg: MessageEntity) -> dict[str, Any]:
        return {
            "id": msg.id,
            "projectId": msg.project_id,
            "channelId": msg.channel_id,
            "senderId": msg.sender_id,
            "senderName": msg.sender_name,
            "content": "Tin nhắn đã bị thu hồi" if msg.is_deleted else msg.content,
            "replyToId": msg.reply_to_id,
            "isEdited": msg.is_edited,
            "isDeleted": msg.is_deleted,
            "readBy": list(msg.read_by),
            "createdAt": msg.created_at,
            "updatedAt": msg.updated_at,
        }

    # Liệt kê danh sách kênh chat của dự án kèm số lượng tin nhắn chưa đọc đối với người dùng hiện tại
    def list_channels(self, project_id: str, current_user_id: str) -> dict[str, Any]:
        self.store.require_project_member(project_id, current_user_id)
        channels = self.store.get_project_channels(project_id)
        items: list[dict[str, Any]] = []
        total_unread = 0

        for channel in channels:
            if channel.is_direct and channel.participant_ids and current_user_id not in channel.participant_ids:
                continue
            channel_msgs = self.store.get_channel_messages(channel.id)
            unread_count = sum(
                1
                for m in channel_msgs
                if not m.is_deleted and current_user_id not in m.read_by
            )
            total_unread += unread_count
            typing_users = sorted(self.store.typing_states.get((project_id, channel.id), set()))

            items.append(
                {
                    "id": channel.id,
                    "projectId": channel.project_id,
                    "name": channel.name,
                    "displayName": channel.name if channel.is_direct else f"#{channel.name}",
                    "description": channel.description,
                    "isDirect": channel.is_direct,
                    "participantIds": list(channel.participant_ids),
                    "unreadCount": unread_count,
                    "messageCount": len(channel_msgs),
                    "typingUserIds": typing_users,
                }
            )

        online_user_ids = get_ws_manager().get_online_users(project_id)
        return {
            "projectId": project_id,
            "totalUnread": total_unread,
            "onlineUserIds": online_user_ids,
            "channels": items,
        }

    def create_channel(
        self,
        project_id: str,
        payload: CreateChannelRequest | dict[str, Any],
        actor_id: str,
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        req = (
            payload
            if isinstance(payload, CreateChannelRequest)
            else CreateChannelRequest.from_dict(payload)
        )
        participants = list(dict.fromkeys(req.participant_ids))
        if req.is_direct and actor_id not in participants:
            participants.append(actor_id)
        if req.is_direct:
            for pid in participants:
                if self.store.get_member_role(project_id, pid) is None:
                    raise PermissionDeniedError("Người nhận tin nhắn trực tiếp phải là thành viên của dự án.")

        # Tránh tạo trùng hội thoại DM giữa cùng một cặp thành viên trong dự án
        if req.is_direct and participants:
            target_set = set(participants)
            for existing in self.store.get_project_channels(project_id):
                if existing.is_direct and set(existing.participant_ids) == target_set:
                    return {
                        "id": existing.id,
                        "projectId": existing.project_id,
                        "name": existing.name,
                        "displayName": existing.name,
                        "description": existing.description,
                        "isDirect": True,
                        "participantIds": list(existing.participant_ids),
                        "unreadCount": 0,
                    }

        channel = ChannelEntity(
            id=f"chan-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            name=req.name,
            description=req.description,
            is_direct=req.is_direct,
            participant_ids=participants,
            created_at=utc_now_iso(),
        )
        self.store.channels[channel.id] = channel
        self.store.persist()
        return {
            "id": channel.id,
            "projectId": channel.project_id,
            "name": channel.name,
            "displayName": channel.name if channel.is_direct else f"#{channel.name}",
            "description": channel.description,
            "isDirect": channel.is_direct,
            "participantIds": list(channel.participant_ids),
            "unreadCount": 0,
        }

    def list_messages(self, project_id: str, channel_ref: str, actor_id: str) -> dict[str, Any]:
        channel = self._resolve_channel(project_id, channel_ref, actor_id)
        messages = [
            self.serialize_message(m)
            for m in self.store.get_channel_messages(channel.id)
        ]
        typing_users = sorted(self.store.typing_states.get((project_id, channel.id), set()))
        return {
            "projectId": project_id,
            "channelId": channel.id,
            "channelName": channel.name,
            "typingUserIds": typing_users,
            "items": messages,
        }

    # Gửi tin nhắn mới (hỗ trợ trả lời tin nhắn trước đó), tự động đánh dấu người gửi đã đọc và phát sự kiện realtime
    def send_message(
        self,
        project_id: str,
        channel_ref: str,
        sender_id: str,
        sender_name: str,
        payload: SendMessageRequest | dict[str, Any],
    ) -> dict[str, Any]:
        channel = self._resolve_channel(project_id, channel_ref, sender_id)
        req = (
            payload
            if isinstance(payload, SendMessageRequest)
            else SendMessageRequest.from_dict(payload)
        )
        if req.reply_to_id:
            parent_msg = self.store.messages.get(req.reply_to_id)
            if parent_msg is None or parent_msg.channel_id != channel.id:
                raise NotFoundError(f"Không tìm thấy tin nhắn gốc '{req.reply_to_id}' để trả lời.")

        now = utc_now_iso()
        msg = MessageEntity(
            id=f"msg-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            channel_id=channel.id,
            sender_id=sender_id,
            sender_name=sender_name,
            content=req.content,
            reply_to_id=req.reply_to_id,
            is_edited=False,
            is_deleted=False,
            read_by=[sender_id],
            created_at=now,
            updated_at=now,
        )
        self.store.messages[msg.id] = msg

        # Khi đã gửi tin nhắn thì xóa trạng thái đang soạn tin của người gửi
        self.store.typing_states.setdefault((project_id, channel.id), set()).discard(sender_id)
        self.store.persist()

        serialized = self.serialize_message(msg)
        self.broker.publish(
            topic="chat.message.sent",
            project_id=project_id,
            actor_id=sender_id,
            payload={"channel_id": channel.id, "message": serialized},
        )
        return serialized

    def edit_message(
        self,
        project_id: str,
        message_id: str,
        actor_id: str,
        payload: EditMessageRequest | dict[str, Any],
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        msg = self.store.messages.get(message_id)
        if msg is None or msg.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy tin nhắn '{message_id}'.")
        if msg.sender_id != actor_id:
            raise PermissionDeniedError("Bạn chỉ có thể chỉnh sửa tin nhắn của chính mình.")
        if msg.is_deleted:
            raise ValidationError("Không thể chỉnh sửa tin nhắn đã bị thu hồi.")

        req = (
            payload
            if isinstance(payload, EditMessageRequest)
            else EditMessageRequest.from_dict(payload)
        )
        msg.content = req.content
        msg.is_edited = True
        msg.updated_at = utc_now_iso()
        self.store.persist()
        serialized = self.serialize_message(msg)
        self.broker.publish(
            topic="chat.message.edited",
            project_id=project_id,
            actor_id=actor_id,
            payload={"channel_id": msg.channel_id, "message": serialized},
        )
        return serialized

    def delete_message(
        self,
        project_id: str,
        message_id: str,
        actor_id: str,
    ) -> dict[str, Any]:
        self.store.require_project_member(project_id, actor_id)
        msg = self.store.messages.get(message_id)
        if msg is None or msg.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy tin nhắn '{message_id}'.")
        if msg.sender_id != actor_id:
            raise PermissionDeniedError("Bạn chỉ có thể xóa tin nhắn của chính mình.")

        msg.is_deleted = True
        msg.updated_at = utc_now_iso()
        self.store.persist()
        serialized = self.serialize_message(msg)
        self.broker.publish(
            topic="chat.message.deleted",
            project_id=project_id,
            actor_id=actor_id,
            payload={"channel_id": msg.channel_id, "message": serialized},
        )
        return serialized

    def mark_channel_read(
        self,
        project_id: str,
        channel_ref: str,
        user_id: str,
    ) -> dict[str, Any]:
        channel = self._resolve_channel(project_id, channel_ref, user_id)
        marked = 0
        for msg in self.store.get_channel_messages(channel.id):
            if user_id not in msg.read_by:
                msg.read_by.append(user_id)
                marked += 1
        if marked > 0:
            self.store.persist()
        return {
            "projectId": project_id,
            "channelId": channel.id,
            "markedReadCount": marked,
        }

    def set_typing_status(
        self,
        project_id: str,
        channel_ref: str,
        user_id: str,
        payload: TypingStateRequest | dict[str, Any],
    ) -> dict[str, Any]:
        channel = self._resolve_channel(project_id, channel_ref, user_id)
        req = (
            payload
            if isinstance(payload, TypingStateRequest)
            else TypingStateRequest.from_dict(payload)
        )
        typing_set = self.store.typing_states.setdefault((project_id, channel.id), set())
        if req.is_typing:
            typing_set.add(user_id)
        else:
            typing_set.discard(user_id)
        state = {
            "projectId": project_id,
            "channelId": channel.id,
            "typingUserIds": sorted(typing_set),
        }
        self.broker.publish(
            topic="chat.typing",
            project_id=project_id,
            actor_id=user_id,
            payload=state,
        )
        return state


def get_chat_service() -> ChatService:
    return ChatService(get_db_store(), get_pubsub_broker())
