"""
Tác dụng của file: Khởi tạo phân hệ `chat` phụ trách trao đổi tin nhắn theo kênh dự án, tin nhắn trực tiếp (DM) và WebSocket.
"""

from app.modules.chat.router import router
from app.modules.chat.service import ChatService, get_chat_service

__all__ = ["router", "ChatService", "get_chat_service"]
