"""
Tác dụng của file: Cung cấp tầng tương thích (Compatibility & Routing Layer) cho FastAPI.
Khi môi trường đã cài đặt `fastapi`, module sử dụng trực tiếp `FastAPI`, `APIRouter`, `Depends`, `Query`, `Header`, `WebSocket`.
Khi chạy kiểm thử độc lập trên môi trường Python thuần chưa cài wheel ngoài, module cung cấp bộ định tuyến tương đương để mọi router và unit test vẫn thực thi đầy đủ.
"""

from __future__ import annotations

import inspect
from dataclasses import asdict, is_dataclass
from typing import Any, Callable

from app.core.exceptions import TeamHubError

try:
    from fastapi import (  # type: ignore[import-not-found]
        APIRouter as _FastAPIRouter,
        Depends,
        FastAPI as _FastAPIApp,
        Header,
        HTTPException,
        Query,
        Request,
        WebSocket,
        WebSocketDisconnect,
    )
    from fastapi.middleware.cors import CORSMiddleware  # type: ignore[import-not-found]
    from fastapi.responses import JSONResponse, PlainTextResponse, Response  # type: ignore[import-not-found]

    FASTAPI_AVAILABLE = True
except ModuleNotFoundError:
    FASTAPI_AVAILABLE = False

    class HTTPException(Exception):
        """Ngoại lệ HTTP tương thích với FastAPI khi chạy môi trường Python tiêu chuẩn."""

        def __init__(self, status_code: int, detail: Any = None) -> None:
            super().__init__(str(detail))
            self.status_code = status_code
            self.detail = detail

    def Depends(dependency: Callable[..., Any] | None = None) -> Any:  # noqa: N802
        return dependency

    def Query(default: Any = None, **_kwargs: Any) -> Any:  # noqa: N802
        return default

    def Header(default: Any = None, **_kwargs: Any) -> Any:  # noqa: N802
        return default

    class Request:
        """Đối tượng Request tối giản phục vụ kiểm thử nội bộ."""

        def __init__(self, headers: dict[str, str] | None = None) -> None:
            self.headers = headers or {}

    class WebSocketDisconnect(Exception):
        """Ngoại lệ ngắt kết nối WebSocket."""

    class WebSocket:
        """Mô phỏng giao diện kết nối WebSocket hai chiều phục vụ kiểm thử và truyền thông điệp."""

        def __init__(self) -> None:
            self.accepted = False
            self.closed = False
            self.sent_messages: list[dict[str, Any]] = []
            self.incoming_queue: list[dict[str, Any]] = []

        async def accept(self) -> None:
            self.accepted = True

        async def send_json(self, data: dict[str, Any]) -> None:
            self.sent_messages.append(data)

        async def receive_json(self) -> dict[str, Any]:
            if not self.incoming_queue:
                raise WebSocketDisconnect()
            return self.incoming_queue.pop(0)

        async def close(self, code: int = 1000) -> None:
            self.closed = True
            self.close_code = code

    class JSONResponse:
        """Đối tượng phản hồi JSON chuẩn hóa."""

        def __init__(self, content: Any, status_code: int = 200) -> None:
            self.content = content
            self.status_code = status_code

    class PlainTextResponse:
        """Đối tượng phản hồi văn bản thuần (ví dụ nội dung tệp lịch .ics)."""

        def __init__(
            self,
            content: str,
            status_code: int = 200,
            media_type: str = "text/plain",
            headers: dict[str, str] | None = None,
        ) -> None:
            self.content = content
            self.status_code = status_code
            self.media_type = media_type
            self.headers = headers or {}

    class Response:
        """Đối tượng phản hồi nhị phân (ví dụ tải hoặc xem trước tệp đính kèm)."""

        def __init__(
            self,
            content: bytes = b"",
            status_code: int = 200,
            media_type: str = "application/octet-stream",
            headers: dict[str, str] | None = None,
        ) -> None:
            self.body = content if isinstance(content, (bytes, bytearray)) else str(content).encode("utf-8")
            self.content = self.body
            self.status_code = status_code
            self.media_type = media_type
            self.headers = headers or {}

    class CORSMiddleware:
        """Placeholder cấu hình CORS middleware."""


class RouteDefinition:
    """Lưu thông tin ánh xạ một endpoint HTTP hoặc WebSocket trong bộ định tuyến."""

    def __init__(
        self,
        method: str,
        path: str,
        endpoint: Callable[..., Any],
        status_code: int = 200,
        tags: list[str] | None = None,
        summary: str | None = None,
    ) -> None:
        self.method = method.upper()
        self.path = path
        self.endpoint = endpoint
        self.status_code = status_code
        self.tags = tags or []
        self.summary = summary or endpoint.__doc__ or ""


class APIRouter:
    """
    Bộ định tuyến module hóa tương thích hoàn toàn với FastAPI APIRouter.
    Lưu trữ danh sách route của từng phân hệ và tự động gắn vào FastAPI chính khi khởi chạy.
    """

    def __init__(self, prefix: str = "", tags: list[str] | None = None) -> None:
        self.prefix = prefix.rstrip("/")
        self.tags = tags or []
        self.routes_registry: list[RouteDefinition] = []
        self._native_router = (
            _FastAPIRouter(prefix=self.prefix, tags=self.tags)
            if FASTAPI_AVAILABLE
            else None
        )

    def _register(
        self,
        method: str,
        path: str,
        status_code: int = 200,
        summary: str | None = None,
        **kwargs: Any,
    ) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
        normalized_path = path if path.startswith("/") else f"/{path}"
        full_path = f"{self.prefix}{normalized_path}" if normalized_path != "/" else (self.prefix or "/")

        def decorator(func: Callable[..., Any]) -> Callable[..., Any]:
            self.routes_registry.append(
                RouteDefinition(
                    method=method,
                    path=full_path,
                    endpoint=func,
                    status_code=status_code,
                    tags=self.tags,
                    summary=summary,
                )
            )
            if self._native_router is not None:
                native_method = getattr(self._native_router, method.lower())
                native_method(
                    normalized_path,
                    status_code=status_code,
                    summary=summary,
                    **kwargs,
                )(func)
            return func

        return decorator

    def get(self, path: str, status_code: int = 200, summary: str | None = None, **kwargs: Any) -> Any:
        return self._register("GET", path, status_code=status_code, summary=summary, **kwargs)

    def post(self, path: str, status_code: int = 200, summary: str | None = None, **kwargs: Any) -> Any:
        return self._register("POST", path, status_code=status_code, summary=summary, **kwargs)

    def put(self, path: str, status_code: int = 200, summary: str | None = None, **kwargs: Any) -> Any:
        return self._register("PUT", path, status_code=status_code, summary=summary, **kwargs)

    def patch(self, path: str, status_code: int = 200, summary: str | None = None, **kwargs: Any) -> Any:
        return self._register("PATCH", path, status_code=status_code, summary=summary, **kwargs)

    def delete(self, path: str, status_code: int = 200, summary: str | None = None, **kwargs: Any) -> Any:
        return self._register("DELETE", path, status_code=status_code, summary=summary, **kwargs)

    def websocket(self, path: str) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
        normalized_path = path if path.startswith("/") else f"/{path}"
        full_path = f"{self.prefix}{normalized_path}"

        def decorator(func: Callable[..., Any]) -> Callable[..., Any]:
            self.routes_registry.append(
                RouteDefinition(
                    method="WEBSOCKET",
                    path=full_path,
                    endpoint=func,
                    tags=self.tags,
                )
            )
            if self._native_router is not None:
                self._native_router.websocket(normalized_path)(func)
            return func

        return decorator


# Chuẩn hóa dữ liệu trả về từ dataclass/model sang kiểu từ điển JSON tuần tự hóa được
def serialize_payload(value: Any) -> Any:
    if hasattr(value, "to_dict") and callable(value.to_dict):
        return serialize_payload(value.to_dict())
    if is_dataclass(value) and not isinstance(value, type):
        return serialize_payload(asdict(value))
    if isinstance(value, list):
        return [serialize_payload(item) for item in value]
    if isinstance(value, dict):
        return {k: serialize_payload(v) for k, v in value.items()}
    return value


class TeamHubApplication:
    """
    Lớp bao bọc ứng dụng FastAPI chính của TeamHub.
    Khi có FastAPI, đối tượng `native_app` là instance `fastapi.FastAPI` đầy đủ (OpenAPI, middleware, ASGI).
    Đồng thời cung cấp `dispatch()` để kiểm thử trực tiếp mọi route HTTP trong bộ test mà không phụ thuộc mạng ngoài.
    """

    def __init__(
        self,
        title: str,
        version: str,
        description: str,
        lifespan: Any = None,
    ) -> None:
        self.title = title
        self.version = version
        self.description = description
        self.routes_registry: list[RouteDefinition] = []
        self.native_app = (
            _FastAPIApp(
                title=title,
                version=version,
                description=description,
                lifespan=lifespan,
            )
            if FASTAPI_AVAILABLE
            else None
        )
        if self.native_app is not None:
            self._register_native_exception_handlers()

    def _register_native_exception_handlers(self) -> None:
        assert self.native_app is not None

        @self.native_app.exception_handler(TeamHubError)
        async def _handle_domain_error(_request: Any, exc: TeamHubError) -> Any:
            return JSONResponse(status_code=exc.status_code, content=exc.to_dict())

    def add_cors(self, allowed_origins: list[str]) -> None:
        if self.native_app is not None:
            self.native_app.add_middleware(
                CORSMiddleware,
                allow_origins=allowed_origins,
                allow_credentials=True,
                allow_methods=["*"],
                allow_headers=["*"],
            )

    def include_router(self, router: APIRouter, prefix: str = "") -> None:
        clean_prefix = prefix.rstrip("/")
        for route in router.routes_registry:
            combined_path = f"{clean_prefix}{route.path}" if clean_prefix else route.path
            self.routes_registry.append(
                RouteDefinition(
                    method=route.method,
                    path=combined_path,
                    endpoint=route.endpoint,
                    status_code=route.status_code,
                    tags=route.tags,
                    summary=route.summary,
                )
            )
        if self.native_app is not None and router._native_router is not None:
            self.native_app.include_router(router._native_router, prefix=clean_prefix)

    def get(self, path: str, status_code: int = 200, tags: list[str] | None = None, summary: str | None = None) -> Any:
        def decorator(func: Callable[..., Any]) -> Callable[..., Any]:
            self.routes_registry.append(
                RouteDefinition(
                    method="GET",
                    path=path,
                    endpoint=func,
                    status_code=status_code,
                    tags=tags,
                    summary=summary,
                )
            )
            if self.native_app is not None:
                self.native_app.get(path, status_code=status_code, tags=tags, summary=summary)(func)
            return func

        return decorator

    # Khớp đường dẫn URL động (ví dụ /api/v1/projects/{project_id}/tasks) và trích xuất path params
    @staticmethod
    def _match_path(pattern: str, actual_path: str) -> dict[str, str] | None:
        pattern_parts = [p for p in pattern.strip("/").split("/") if p]
        actual_parts = [p for p in actual_path.strip("/").split("/") if p]
        if len(pattern_parts) != len(actual_parts):
            return None
        extracted: dict[str, str] = {}
        for pat, act in zip(pattern_parts, actual_parts):
            if pat.startswith("{") and pat.endswith("}"):
                param_name = pat[1:-1]
                extracted[param_name] = act
            elif pat != act:
                return None
        return extracted

    # Ép kiểu tham số query sang bool/int an toàn theo type annotation khi gọi trực tiếp dispatch()
    @staticmethod
    def _coerce_query_value(raw_value: Any, annotation: Any) -> Any:
        ann_str = str(annotation).lower()
        if "bool" in ann_str and isinstance(raw_value, str):
            return raw_value.strip().lower() in {"1", "true", "yes", "on"}
        if "int" in ann_str and isinstance(raw_value, str) and raw_value.strip().lstrip("-").isdigit():
            return int(raw_value.strip())
        return raw_value

    # Giải nén giá trị mặc định từ FastAPI Depends/Query/Header khi chạy dispatch() nội bộ
    @staticmethod
    def _resolve_param_default(
        param: inspect.Parameter,
        req_headers: dict[str, str],
        query_params: dict[str, Any] | None = None,
    ) -> tuple[bool, Any]:
        default = param.default
        if default is inspect.Parameter.empty:
            return False, None
        qparams = query_params or {}

        def _invoke_dependency(dep_fn: Callable[..., Any]) -> Any:
            dep_sig = inspect.signature(dep_fn)
            dep_kwargs: dict[str, Any] = {}
            if "authorization" in dep_sig.parameters:
                dep_kwargs["authorization"] = req_headers.get("authorization")
            if "token" in dep_sig.parameters:
                dep_kwargs["token"] = qparams.get("token")
            return dep_fn(**dep_kwargs)

        # FastAPI Depends(fn) giữ hàm tại thuộc tính .dependency
        dependency = getattr(default, "dependency", None)
        if callable(dependency):
            return True, _invoke_dependency(dependency)

        # Fallback Depends(fn) ở chế độ stdlib trả về trực tiếp callable
        if callable(default):
            return True, _invoke_dependency(default)

        # FastAPI Query(default=...) / Header(default=...) giữ giá trị tại thuộc tính .default
        if hasattr(default, "default"):
            inner_default = getattr(default, "default")
            if inner_default is Ellipsis:
                return False, None
            return True, inner_default

        return True, default

    # Điều phối một lời gọi HTTP giả lập tới đúng endpoint handler để kiểm thử nhanh và chính xác
    def dispatch(
        self,
        method: str,
        path: str,
        *,
        body: Any = None,
        query: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> tuple[int, Any]:
        query_params = query or {}
        req_headers = {k.lower(): v for k, v in (headers or {}).items()}
        upper_method = method.upper()

        for route in self.routes_registry:
            if route.method != upper_method:
                continue
            path_params = self._match_path(route.path, path)
            if path_params is None:
                continue

            try:
                sig = inspect.signature(route.endpoint)
                call_kwargs: dict[str, Any] = {}
                for param_name, param in sig.parameters.items():
                    if param_name in path_params:
                        call_kwargs[param_name] = path_params[param_name]
                    elif param_name in query_params:
                        call_kwargs[param_name] = self._coerce_query_value(
                            query_params[param_name],
                            param.annotation,
                        )
                    elif param_name == "authorization":
                        call_kwargs[param_name] = req_headers.get("authorization")
                    elif param_name in {"payload", "data", "body", "request_data"} and body is not None:
                        annotation = param.annotation
                        if (
                            isinstance(body, dict)
                            and hasattr(annotation, "from_dict")
                            and callable(annotation.from_dict)
                        ):
                            call_kwargs[param_name] = annotation.from_dict(body)
                        else:
                            call_kwargs[param_name] = body
                    else:
                        has_val, resolved = self._resolve_param_default(param, req_headers, query_params)
                        if has_val:
                            call_kwargs[param_name] = resolved

                result = route.endpoint(**call_kwargs)
                if isinstance(result, PlainTextResponse):
                    text_body = (
                        result.body.decode("utf-8")
                        if hasattr(result, "body") and isinstance(result.body, (bytes, bytearray))
                        else getattr(result, "content", "")
                    )
                    return result.status_code, text_body
                if isinstance(result, JSONResponse):
                    if hasattr(result, "body") and isinstance(result.body, (bytes, bytearray)):
                        import json

                        return result.status_code, json.loads(result.body.decode("utf-8"))
                    return result.status_code, serialize_payload(getattr(result, "content", None))
                if isinstance(result, Response):
                    raw_body = (
                        bytes(result.body)
                        if hasattr(result, "body") and isinstance(result.body, (bytes, bytearray))
                        else bytes(getattr(result, "content", b""))
                    )
                    return result.status_code, raw_body
                return route.status_code, serialize_payload(result)
            except TeamHubError as exc:
                return exc.status_code, exc.to_dict()
            except HTTPException as exc:
                return exc.status_code, {"error": "HTTP_ERROR", "message": exc.detail}

        return 404, {"error": "ROUTE_NOT_FOUND", "message": f"Không tìm thấy đường dẫn {upper_method} {path}"}

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        if self.native_app is not None:
            await self.native_app(scope, receive, send)
            return
        raise RuntimeError("Cần cài đặt fastapi và uvicorn để chạy ASGI server.")


__all__ = [
    "FASTAPI_AVAILABLE",
    "APIRouter",
    "TeamHubApplication",
    "Depends",
    "Query",
    "Header",
    "Request",
    "WebSocket",
    "WebSocketDisconnect",
    "HTTPException",
    "JSONResponse",
    "PlainTextResponse",
    "Response",
    "serialize_payload",
]
