<!-- Tác dụng của file: Tài liệu hướng dẫn chi tiết về kiến trúc module, danh sách API, cách cài đặt, chạy server và kiểm thử cho Backend TeamHub. -->

# TeamHub Backend

Hệ thống Backend độc lập cho nền tảng hỗ trợ làm việc nhóm **TeamHub**, được thiết kế theo kiến trúc phân tách module nghiệp vụ rõ ràng (Domain-Driven Modular Architecture) 

## 1. Cấu trúc thư mục & Tác dụng từng file

```text
teamhub/backend/
├── README.md                        # Tài liệu kiến trúc, hướng dẫn chạy và kiểm thử Backend
├── .env.example                     # Mẫu biến môi trường (PostgreSQL, Redis, JWT, CORS, SMTP)
├── pyproject.toml                   # Cấu hình đóng gói Python (PEP 621) và cấu hình Pytest
├── requirements.txt                 # Danh sách thư viện cài đặt qua pip
├── Dockerfile                       # Đóng gói container cho dịch vụ FastAPI Backend
├── docker-compose.yml               # Khởi tạo PostgreSQL, Redis và Backend container độc lập
├── app/
│   ├── __init__.py                  # Khởi tạo package ứng dụng Backend
│   ├── main.py                      # Điểm khởi chạy FastAPI, cấu hình CORS và gắn kết 6 phân hệ
│   ├── core/                        # Module nền tảng: cấu hình, bảo mật, ngoại lệ và định tuyến
│   │   ├── __init__.py
│   │   ├── config.py                # Quản lý cấu hình tập trung từ biến môi trường / .env
│   │   ├── exceptions.py            # Hệ thống ngoại lệ nghiệp vụ chuẩn hóa (401, 403, 404, 409, 422)
│   │   ├── security.py              # Băm mật khẩu PBKDF2-SHA256, JWT HS256 và phân quyền RBAC
│   │   └── framework.py             # Tầng kết nối FastAPI & bộ điều phối kiểm thử độc lập
│   ├── db/                          # Module cơ sở dữ liệu & dữ liệu mẫu
│   │   ├── __init__.py
│   │   ├── base.py                  # Lược đồ SQL PostgreSQL (12 bảng) và các thực thể dữ liệu
│   │   ├── session.py               # Kho lưu trữ dữ liệu (DatabaseStore / Repository Layer)
│   │   └── seed.py                  # Dữ liệu mẫu (5 thành viên, 6 dự án, 4 cột Kanban, task, chat, lịch họp)
│   ├── pubsub/                      # Module thời gian thực & xử lý nền Publish/Subscribe
│   │   ├── __init__.py
│   │   ├── broker.py                # Bộ trung gian Publish/Subscribe có chống trùng lặp (Idempotency)
│   │   ├── websocket_manager.py     # Quản lý kết nối WebSocket theo dự án và trạng thái trực tuyến
│   │   └── notification_worker.py   # Tiến trình nền tạo thông báo In-App và gửi Email kèm tệp lịch .ics
│   └── modules/                     # 6 Phân hệ nghiệp vụ độc lập
│       ├── __init__.py
│       ├── auth_users/              # Phân hệ 1: Đăng ký, Đăng nhập (Email/Google), Hồ sơ (VI/EN), Thông báo
│       │   ├── __init__.py
│       │   ├── schemas.py
│       │   ├── service.py
│       │   └── router.py
│       ├── projects/                # Phân hệ 2: Workspace, Danh mục dự án (CRUD/Lọc), Mã mời & Phân quyền
│       │   ├── __init__.py
│       │   ├── schemas.py
│       │   ├── service.py
│       │   └── router.py
│       ├── tasks/                   # Phân hệ 3: Bảng Kanban, Chế độ Danh sách, Kéo thả cột & Bình luận
│       │   ├── __init__.py
│       │   ├── schemas.py
│       │   ├── service.py
│       │   └── router.py
│       ├── chat/                    # Phân hệ 4: Kênh chat, Tin nhắn trực tiếp, Đang gõ, Đã đọc & WebSocket
│       │   ├── __init__.py
│       │   ├── schemas.py
│       │   ├── service.py
│       │   └── router.py
│       ├── calendar_meetings/       # Phân hệ 5: Đặt lịch họp, RSVP, Xuất .ics, Nhắc lịch Pub/Sub & Lịch chung
│       │   ├── __init__.py
│       │   ├── schemas.py
│       │   ├── service.py
│       │   └── router.py
│       └── analytics/               # Phân hệ 6: Tổng quan dự án & Thống kê tiến độ, quá hạn, đóng góp thành viên
│           ├── __init__.py
│           ├── schemas.py
│           ├── service.py
│           └── router.py
└── tests/                           # Bộ kiểm thử đơn vị (Unit Test) và tích hợp (Integration Test)
    ├── __init__.py
    ├── conftest.py
    ├── test_auth_and_projects.py
    ├── test_tasks_and_analytics.py
    └── test_chat_meetings_pubsub.py
```

## 2. Chạy kiểm thử (Unit & Integration Tests)

Từ thư mục `teamhub/backend`:

```sh
python3 -m unittest discover -s tests -v
```

Hoặc khi đã cài đặt `pytest`:

```sh
pytest
```

## 3. Cài đặt và chạy máy chủ API (FastAPI + Uvicorn)

```sh
cd teamhub/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Tài liệu Swagger UI: `http://localhost:8000/docs`
- Kiểm tra trạng thái hệ thống: `GET http://localhost:8000/health`
