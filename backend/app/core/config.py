"""
Tác dụng của file: Quản lý toàn bộ cấu hình và biến môi trường của hệ thống Backend TeamHub.
Đọc giá trị từ biến môi trường hoặc file `.env`, cung cấp thông số kết nối PostgreSQL, Redis, JWT, CORS và SMTP.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path


# Đọc các cặp KEY=VALUE từ file .env (nếu tồn tại) để nạp vào cấu hình mặc định
def _load_dotenv_file(env_path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not env_path.exists():
        return values
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, raw_val = line.split("=", 1)
        cleaned_val = raw_val.strip().strip('"').strip("'")
        values[key.strip()] = cleaned_val
    return values


@dataclass(frozen=True)
class Settings:
    """Đối tượng lưu trữ cấu hình tập trung của ứng dụng Backend."""

    app_name: str = "TeamHub Backend API"
    app_env: str = "development"
    app_version: str = "1.0.0"
    api_v1_prefix: str = "/api/v1"
    debug: bool = True

    host: str = "0.0.0.0"
    port: int = 8000
    allowed_origins: list[str] = field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://localhost:4173",
        ]
    )

    database_url: str = "postgresql+psycopg://teamhub:teamhub_secret@localhost:5432/teamhub_db"
    redis_url: str = "redis://localhost:6379/0"

    jwt_secret_key: str = "change-this-secret-key-in-production-teamhub-hust-2026"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = "noreply@teamhub.edu.vn"
    smtp_password: str = ""
    email_from: str = "TeamHub Notification <noreply@teamhub.edu.vn>"
    meeting_reminder_minutes_before: int = 15


# Khởi tạo và lưu cache đối tượng Settings để tái sử dụng xuyên suốt vòng đời ứng dụng
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    backend_root = Path(__file__).resolve().parents[2]
    dotenv_values = _load_dotenv_file(backend_root / ".env")

    def _get(key: str, default: str) -> str:
        return os.environ.get(key, dotenv_values.get(key, default))

    raw_origins = _get("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173")
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

    return Settings(
        app_name=_get("APP_NAME", "TeamHub Backend API"),
        app_env=_get("APP_ENV", "development"),
        app_version=_get("APP_VERSION", "1.0.0"),
        api_v1_prefix=_get("API_V1_PREFIX", "/api/v1"),
        debug=_get("DEBUG", "true").lower() in {"1", "true", "yes"},
        host=_get("HOST", "0.0.0.0"),
        port=int(_get("PORT", "8000")),
        allowed_origins=origins,
        database_url=_get(
            "DATABASE_URL",
            "postgresql+psycopg://teamhub:teamhub_secret@localhost:5432/teamhub_db",
        ),
        redis_url=_get("REDIS_URL", "redis://localhost:6379/0"),
        jwt_secret_key=_get(
            "JWT_SECRET_KEY",
            "change-this-secret-key-in-production-teamhub-hust-2026",
        ),
        jwt_algorithm=_get("JWT_ALGORITHM", "HS256"),
        access_token_expire_minutes=int(_get("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")),
        smtp_host=_get("SMTP_HOST", "smtp.gmail.com"),
        smtp_port=int(_get("SMTP_PORT", "587")),
        smtp_user=_get("SMTP_USER", "noreply@teamhub.edu.vn"),
        smtp_password=_get("SMTP_PASSWORD", ""),
        email_from=_get("EMAIL_FROM", "TeamHub Notification <noreply@teamhub.edu.vn>"),
        meeting_reminder_minutes_before=int(_get("MEETING_REMINDER_MINUTES_BEFORE", "15")),
    )
