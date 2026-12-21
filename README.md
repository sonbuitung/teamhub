<p align="center">
  <img src="./assets/teamhub-logo-v2.png" alt="TeamHub Logo" width="280" />
</p>

# TeamHub

Nền tảng web hỗ trợ làm việc nhóm (Học phần Kỹ thuật phần mềm — SoICT, HUST), tập hợp **quản lý dự án**, **bảng công việc Kanban & Danh sách**, **chat thời gian thực**, **lịch họp kèm Pub/Sub nhắc lịch** và **thống kê tiến độ** trong một không gian làm việc thống nhất, hỗ trợ song ngữ **Tiếng Việt / English**.

---

## Tính năng chính

| Phân hệ | Tính năng tiêu biểu |
|---|---|
| **Xác thực & Hồ sơ** | Đăng ký/đăng nhập (Email hoặc Google), JWT HS256, hồ sơ cá nhân, chuyển đổi ngôn ngữ VI/EN, thông báo In-App realtime |
| **Dự án & RBAC** | Danh mục dự án (lưới/danh sách, tìm kiếm, lọc trạng thái & học kỳ), tạo/sửa/xóa dự án, tham gia bằng mã mời (`INV-...`), phân quyền `owner` / `admin` / `member` |
| **Kanban & Danh sách** | Kéo-thả cột/thẻ (`@dnd-kit`), tùy chỉnh cột trạng thái, mức ưu tiên, nhãn, hạn hoàn thành, bình luận công việc, chuyển đổi Bảng ↔ Danh sách giữ bộ lọc qua URL |
| **Trò chuyện (Chat)** | Kênh nhóm & tin nhắn trực tiếp (DM), trả lời trích dẫn, sửa/thu hồi tin nhắn, đếm tin chưa đọc, trạng thái đang gõ & trực tuyến qua WebSocket |
| **Lịch & Cuộc họp** | Lịch chung hiển thị họp & hạn công việc (Ngày/Tuần/Tháng), kéo-thả dời hạn công việc, tạo/sửa/hủy cuộc họp, RSVP, xuất tệp `.ics`, nhắc lịch nền qua Pub/Sub chống trùng lặp & SMTP |
| **Tổng quan & Thống kê** | KPI tiến độ, biểu đồ phân bổ trạng thái công việc, danh sách quá hạn, bảng đóng góp từng thành viên |

---

## Kiến trúc & Tech Stack

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Chakra UI v3, TanStack Query, `@dnd-kit`, React Hook Form + Zod | SPA giao diện Obsidian Amber, server-state, kéo-thả mượt, WebSocket realtime, i18n VI/EN |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy 2, Psycopg 3, PyJWT, WebSocket | 6 phân hệ REST API (`/api/v1`), RBAC, cầu nối Pub/Sub → WebSocket, bộ lập lịch nhắc họp nền |
| **Database** | PostgreSQL 16 (Docker/Prod) · SQLite cục bộ (Dev fallback) · `memory://` (Unit Test) | 12 bảng quan hệ chuẩn hóa, tự động nạp dữ liệu mẫu khi CSDL trống |
| **Broker & Cache** | Redis 7 (tự dự phòng in-process khi chạy local không bật Redis) | Publish/Subscribe sự kiện có chống trùng lặp (`idempotency_key`) |
| **Reverse Proxy** | Nginx 1.27 (Docker) / Vite Proxy (Dev) | Phục vụ SPA và proxy `/api/*` (REST + WebSocket) & `/health` sang Backend `:8000` |

```text
Browser ──► Frontend (Nginx :5173 -> :80 / Vite :5173)
               ├── Static SPA (React + Chakra UI v3)
               └── Proxy /api/* & /health ──► FastAPI Backend (:8000)
                                                 ├── PostgreSQL 16 (:5432)
                                                 └── Redis 7 Pub/Sub (:6379)
```

> Chi tiết sơ đồ lớp, luồng route và module xem tại [docs/context/ARCHITECTURE.md](./docs/context/ARCHITECTURE.md).

---

## Cấu trúc thư mục

```text
teamHub_3/
├── docker-compose.yml       # Full-stack Compose: postgres + redis + backend + frontend
├── AGENTS.md                # Quy ước phát triển, testing và tài liệu của dự án
├── assets/                  # Logo và tài nguyên thiết kế
├── backend/                 # FastAPI Backend (6 modules, SQLAlchemy, Pub/Sub, Pytest)
│   ├── app/                 # main.py, core/, db/, pubsub/, modules/
│   ├── tests/               # Unit & Integration tests
│   ├── Dockerfile           # Python 3.13-slim container
│   ├── .dockerignore
│   ├── .env.example         # Mẫu biến môi trường Backend
│   └── README.md            # Chi tiết cấu trúc & API Backend
├── frontend/                # React + TypeScript + Chakra UI v3 SPA
│   ├── src/                 # app/, lib/, theme/, components/, pages/, test/
│   ├── Dockerfile           # Multi-stage Node 24-alpine -> Nginx 1.27-alpine
│   ├── .dockerignore
│   ├── nginx.conf           # SPA fallback + reverse proxy REST/WebSocket
│   ├── .env.example         # Mẫu biến môi trường Frontend
│   └── README.md            # Lệnh kiểm tra và quy ước Frontend
└── docs/                    # Tài liệu dự án (bắt đầu từ docs/INDEX.md)
```

---

## Chạy nhanh bằng Docker Compose

Yêu cầu: **Docker** và **Docker Compose v2**.

### 1. Build và khởi chạy toàn bộ stack

```bash
docker compose up --build -d
```

Hoặc chỉ build image trước:

```bash
docker compose build
```

### 2. Dịch vụ & Địa chỉ truy cập

| Dịch vụ | Container | Cổng mặc định | URL / Mục đích |
|---|---|---|---|
| **Frontend (Nginx)** | `teamhub-frontend` | `5173` → `80` | `http://localhost:5173` (Giao diện chính) |
| **Backend (FastAPI)** | `teamhub-backend` | `8000` → `8000` | `http://localhost:8000/docs` (Swagger UI), `/health`, `/` (Test Console) |
| **PostgreSQL 16** | `teamhub-postgres` | `5432` → `5432` | CSDL quan hệ (`teamhub_db`, volume `postgres_data`) |
| **Redis 7** | `teamhub-redis` | `6379` → `6379` | Message Broker Pub/Sub & Cache (volume `redis_data`) |

### 3. Xử lý trùng cổng & Lệnh quản lý thường dùng

Nếu máy đã có PostgreSQL/Redis hoặc dịch vụ khác chiếm cổng mặc định, có thể ghi đè qua biến môi trường:

```bash
# PowerShell (Windows)
$env:POSTGRES_PORT="5433"; docker compose up -d

# Bash / macOS / Linux
POSTGRES_PORT=5433 docker compose up -d
```

| Tác vụ | Lệnh |
|---|---|
| Xem trạng thái & healthcheck | `docker compose ps` |
| Xem log realtime | `docker compose logs -f backend frontend` |
| Kiểm tra kết nối DB/Redis | `curl http://localhost:5173/health` |
| Dừng stack (giữ dữ liệu DB) | `docker compose down` |
| Dừng và xóa sạch dữ liệu volume | `docker compose down -v` |

---

<a id="setup-va-chay-local"></a>

## Setup và chạy local

Yêu cầu môi trường: **Python ≥ 3.11** (khuyến nghị 3.13) và **Node.js ≥ 22** (Docker dùng Node 24).

### 1. Chạy Backend

```bash
cd backend
python -m venv .venv

# Kích hoạt môi trường ảo
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
# Linux / macOS:        source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Tuỳ chỉnh nếu dùng PostgreSQL/Redis/SMTP cục bộ
uvicorn app.main:app --reload --port 8000
```

> Khi chạy local không bật PostgreSQL/Redis, Backend tự động dự phòng sang **SQLite cục bộ** (`backend/teamhub_local.sqlite3`) và **in-process Pub/Sub** để phát triển nhanh. Chi tiết xem [backend/README.md](./backend/README.md).

### 2. Chạy Frontend

Mở terminal thứ hai:

```bash
cd frontend
npm ci
npm run dev
```

- Ứng dụng chạy tại `http://localhost:5173`.
- Vite dev server tự động proxy `/api/*` (gồm WebSocket) và `/health` sang `http://localhost:8000` (có thể đổi bằng `VITE_PROXY_TARGET`).
- Build production & preview cục bộ:

```bash
npm run build
npm run preview
```

---

## Tài khoản mẫu (Seed Data)

Khi khởi chạy lần đầu trên CSDL trống, hệ thống tự nạp 5 người dùng, 1 workspace (`KTPM · Đại học HK2`), 6 dự án, 4 cột Kanban, 8 công việc, 9 kênh chat và 3 cuộc họp.

- **Mật khẩu chung:** `TeamHub@2026`
- **Mã mời dự án mẫu:** `INV-TEAMHUB-EC`

| Họ tên | Email | Vai trò hệ thống |
|---|---|---|
| Hoàng Long | `long.hoang@sis.hust.edu.vn` | `admin` |
| Lê Minh Triết (Lead) | `triet.le@sis.hust.edu.vn` | `owner` |
| Phạm Anh Tuấn | `tuan.pa2417065@sis.hust.edu.vn` | `member` |
| Lã Thanh Tùng | `tung.lt2417069@sis.hust.edu.vn` | `member` |
| Dương Tuấn Phi | `phi.dt2417001@sis.hust.edu.vn` | `member` |

---

## Biến môi trường

| Phạm vi | Biến | Mặc định | Mô tả |
|---|---|---|---|
| **Compose** | `POSTGRES_PORT`, `REDIS_PORT`, `BACKEND_PORT`, `FRONTEND_PORT` | `5432`, `6379`, `8000`, `5173` | Cổng ánh xạ ra máy host |
| **Backend** | `DATABASE_URL` | `postgresql+psycopg://...@localhost:5432/teamhub_db` | Chuỗi kết nối PostgreSQL / SQLite / `memory://` |
| **Backend** | `REDIS_URL` | `redis://localhost:6379/0` | Kết nối Redis Pub/Sub |
| **Backend** | `JWT_SECRET_KEY`, `ACCESS_TOKEN_EXPIRE_MINUTES` | Xem `.env.example`, `1440` | Khóa ký JWT HS256 và thời hạn token (phút) |
| **Backend** | `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Danh sách CORS origins cho phép |
| **Backend** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Xem `backend/.env.example` | Cấu hình gửi email mời họp `.ics` & nhắc lịch |
| **Frontend** | `VITE_API_BASE_URL` | *(rỗng)* | Để trống để dùng proxy `/api`; đặt URL đầy đủ khi deploy tách domain |

> Danh sách đầy đủ xem tại [backend/.env.example](./backend/.env.example) và [frontend/.env.example](./frontend/.env.example).

---

## Kiểm thử & Kiểm tra chất lượng

| Khu vực | Thư mục | Lệnh | Mục đích |
|---|---|---|---|
| **Backend** | `backend/` | `pytest` | Chạy toàn bộ Unit & Integration test (Auth, Projects/RBAC, Tasks, Chat/WS, Calendar/PubSub, Analytics) |
| **Backend** | `backend/` | `python -m unittest discover -s tests -v` | Chạy test bằng thư viện chuẩn Python |
| **Frontend** | `frontend/` | `npm run test:run` | Chạy toàn bộ suite Vitest + React Testing Library |
| **Frontend** | `frontend/` | `npm run lint` | Kiểm tra ESLint (TypeScript, React Hooks) |
| **Frontend** | `frontend/` | `npm run typecheck` | Kiểm tra TypeScript strict (`tsc -b`) |
| **Frontend** | `frontend/` | `npm run build` | Kiểm tra đóng gói production Vite |

---

## Tài liệu liên quan

Bắt đầu tra cứu ngữ cảnh dự án tại [docs/INDEX.md](./docs/INDEX.md):

| Tài liệu | Nội dung |
|---|---|
| [Kiến trúc hệ thống](./docs/context/ARCHITECTURE.md) | Phân lớp full-stack, cấu trúc mã nguồn Frontend và luồng điều hướng |
| [Đề xuất dự án](./docs/context/PROJECT_PROPOSAL.md) | Bài toán, mục tiêu, phạm vi chức năng và quy trình phát triển |
| [Danh mục dự án & RBAC](./docs/context/PROJECT_CATALOG.md) | Đặc tả trang danh mục, bộ lọc, mã mời và phân quyền |
| [Màn hình Workspace](./docs/context/WORKSPACE_SCREENS.md) | Đặc tả Kanban, Danh sách, Chat, Lịch & Tổng quan |
| [Design System](./docs/design/DESIGN.md) · [Input dùng chung](./docs/design/INPUTS.md) | Token Obsidian Amber, typography, quy chuẩn component |
| [Backend README](./backend/README.md) · [Frontend README](./frontend/README.md) | Hướng dẫn chi tiết theo từng phân hệ |
| [QA Frontend](./docs/testing/FRONTEND.md) · [Change log](./docs/context/CHANGE_LOG.md) | Kết quả kiểm thử và lịch sử thay đổi |

---

## Nhóm thực hiện

**Nhóm 05 — Học phần Kỹ thuật phần mềm (SoICT, Đại học Bách khoa Hà Nội, 2026)**

| Thành viên | MSSV |
|---|---|
| Phạm Anh Tuấn | `202417065` |
| Dương Tuấn Phi | `202417001` |
| Bùi Tùng Sơn | `202417021` |
| Trần Xuân Trường | `202417061` |
| Lã Thanh Tùng | `202417069` |

Giảng viên hướng dẫn: **Nguyễn Quốc Tuấn**.
