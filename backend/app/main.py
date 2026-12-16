"""
Tác dụng của file: Điểm khởi chạy trung tâm (Entrypoint) của ứng dụng FastAPI Backend TeamHub.
Khởi tạo ứng dụng, cấu hình CORS, nạp kho dữ liệu cùng tiến trình nền Publish/Subscribe
và gắn kết toàn bộ 6 phân hệ nghiệp vụ (Auth & Users, Projects, Tasks, Chat, Calendar & Meetings, Analytics).
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from app.core.config import get_settings
from app.core.framework import FASTAPI_AVAILABLE, PlainTextResponse, TeamHubApplication
from app.core.playground import PLAYGROUND_HTML
from app.db.session import get_db_store
from app.modules.analytics.router import router as analytics_router
from app.modules.auth_users.router import router as auth_users_router
from app.modules.calendar_meetings.router import router as calendar_meetings_router
from app.modules.chat.router import router as chat_router
from app.modules.projects.router import router as projects_router
from app.modules.tasks.router import router as tasks_router
from app.pubsub.broker import get_pubsub_broker
from app.pubsub.reminder_scheduler import run_reminder_scheduler
from app.pubsub.websocket_manager import get_ws_manager


# Vòng đời FastAPI: gắn event loop cho WebSocketManager và chạy bộ lập lịch nhắc họp nền
@asynccontextmanager
async def _app_lifespan(_app: Any) -> AsyncIterator[None]:
    ws_manager = get_ws_manager()
    ws_manager.set_event_loop(asyncio.get_running_loop())
    stop_event = asyncio.Event()
    scheduler_task = asyncio.create_task(run_reminder_scheduler(stop_event, interval_seconds=60))
    try:
        yield
    finally:
        stop_event.set()
        scheduler_task.cancel()
        try:
            await scheduler_task
        except asyncio.CancelledError:
            pass
        ws_manager.set_event_loop(None)


# Khởi tạo và cấu hình ứng dụng Backend TeamHub hoàn chỉnh
def create_application() -> TeamHubApplication:
    settings = get_settings()
    get_db_store()
    get_pubsub_broker()

    application = TeamHubApplication(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Hệ thống Backend API, WebSocket và Publish/Subscribe độc lập cho nền tảng "
            "hỗ trợ làm việc nhóm TeamHub."
        ),
        lifespan=_app_lifespan,
    )
    application.add_cors(settings.allowed_origins)

    @application.get("/", tags=["System"], summary="Bảng điều khiển Web để Test Tay toàn bộ 6 phân hệ Backend")
    def manual_test_console() -> PlainTextResponse:
        return PlainTextResponse(content=PLAYGROUND_HTML, media_type="text/html")

    @application.get("/health", tags=["System"], summary="Kiểm tra trạng thái hoạt động của Backend")
    def health_check() -> dict[str, Any]:
        store = get_db_store()
        broker = get_pubsub_broker()
        return {
            "status": "ok",
            "service": settings.app_name,
            "version": settings.app_version,
            "environment": settings.app_env,
            "fastapiNative": FASTAPI_AVAILABLE,
            "storageEngine": store.storage_engine,
            "redisConnected": broker.redis_connected,
            "stats": {
                "users": len(store.users),
                "projects": len(store.projects),
                "tasks": len(store.tasks),
                "channels": len(store.channels),
                "meetings": len(store.meetings),
                "publishedEvents": len(broker.published_events),
            },
        }

    api_prefix = settings.api_v1_prefix
    application.include_router(auth_users_router, prefix=api_prefix)
    application.include_router(projects_router, prefix=api_prefix)
    application.include_router(tasks_router, prefix=api_prefix)
    application.include_router(chat_router, prefix=api_prefix)
    application.include_router(calendar_meetings_router, prefix=api_prefix)
    application.include_router(analytics_router, prefix=api_prefix)

    return application


teamhub_app = create_application()
# Khi chạy bằng lệnh `uvicorn app.main:app`, biến `app` trỏ tới FastAPI native app (hoặc ASGI wrapper)
app = teamhub_app.native_app if teamhub_app.native_app is not None else teamhub_app


# Khởi chạy HTTP server tích hợp sẵn khi chạy trực tiếp `python3 -m app.main` (tự động dùng Uvicorn nếu đã cài, hoặc stdlib HTTPServer)
def run_dev_server(host: str | None = None, port: int | None = None) -> None:
    settings = get_settings()
    bind_host = host or settings.host
    bind_port = port or settings.port

    try:
        import uvicorn  # type: ignore[import-not-found]

        uvicorn.run("app.main:app", host=bind_host, port=bind_port, reload=True)
        return
    except ModuleNotFoundError:
        pass

    import json
    import sys
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from urllib.parse import parse_qs, urlparse

    if "--cli" in sys.argv:
        from app.cli import run_interactive_cli

        run_interactive_cli()
        return

    class _BuiltinHandler(BaseHTTPRequestHandler):
        def _handle(self, method: str) -> None:
            parsed = urlparse(self.path)
            query = {k: v[0] if len(v) == 1 else v for k, v in parse_qs(parsed.query).items()}
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw_body = self.rfile.read(length) if length > 0 else b""
            body = json.loads(raw_body.decode("utf-8")) if raw_body else None
            headers = {k: v for k, v in self.headers.items()}

            status_code, payload = teamhub_app.dispatch(
                method,
                parsed.path,
                body=body,
                query=query,
                headers=headers,
            )
            self.send_response(status_code)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            if isinstance(payload, str):
                encoded = payload.encode("utf-8")
                content_type = (
                    "text/html; charset=utf-8"
                    if payload.lstrip().startswith("<!DOCTYPE html>")
                    else "text/calendar; charset=utf-8"
                )
                self.send_header("Content-Type", content_type)
            else:
                encoded = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
                self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(encoded)))
            self.end_headers()
            self.wfile.write(encoded)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            self._handle("GET")

        def do_POST(self) -> None:  # noqa: N802
            self._handle("POST")

        def do_PUT(self) -> None:  # noqa: N802
            self._handle("PUT")

        def do_PATCH(self) -> None:  # noqa: N802
            self._handle("PATCH")

        def do_DELETE(self) -> None:  # noqa: N802
            self._handle("DELETE")

    server = ThreadingHTTPServer((bind_host, bind_port), _BuiltinHandler)
    print(f"TeamHub Backend đang chạy tại http://localhost:{bind_port} (Nhấn Ctrl+C để dừng)")
    print("💡 Hoặc chạy `python3 -m app.cli` để mở Menu Test Tay ngay trên Terminal!")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()


if __name__ == "__main__":
    run_dev_server()

