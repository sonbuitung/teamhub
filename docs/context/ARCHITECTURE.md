# Kiến trúc TeamHub

## Tổng quan Full-Stack

| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Frontend (`teamhub/frontend`) | React 19, TypeScript, Vite, Chakra UI v3, TanStack Query, `@dnd-kit`, RHF + Zod | SPA Obsidian Amber, quản lý server-state, kéo-thả mượt, WebSocket realtime, song ngữ VI/EN |
| Backend (`teamhub/backend`) | FastAPI, Uvicorn, SQLAlchemy 2, WebSocket | 6 phân hệ REST API (`/api/v1`), JWT HS256, RBAC, cầu nối Pub/Sub → WebSocket, nhắc lịch nền |
| Lưu trữ (`app/db/`) | PostgreSQL 16 (production/Docker) / SQLite cục bộ (dev) / `memory://` (unit test) | 12 bảng quan hệ chuẩn hóa, tự động seed nếu CSDL trống |
| Thông điệp & Nền (`app/pubsub/`) | Redis 7 Pub/Sub (dự phòng in-process), SMTP `.ics`, Reminder Scheduler | Phân phối sự kiện chống trùng lặp (`idempotency_key`), tạo thông báo In-App & Email `.ics` |

## Cấu trúc Frontend (`teamhub/frontend/src`)

| Thư mục | Trách nhiệm |
|---|---|
| `app/` | `routes.tsx`, `auth-provider.tsx`, `i18n-provider.tsx`, `workspace-provider.tsx`, `navigation.ts` |
| `lib/` | `api.ts`, `api-types.ts`, `ws.ts`, `query-keys.ts`, `fallback-store.ts` |
| `components/layout/` | `AppShell` (toàn chiều cao, không header), `Sidebar` (nhóm hành động dự án + nhóm cài đặt người dùng gồm Thông báo & Tài khoản/Switch VI-EN), `NotificationsPopover`, `ProfileDialog`, `Breadcrumb` |
| `components/ui/` | Chakra + Query `Provider`, `Tooltip`, [input dùng chung](../design/INPUTS.md) |
| `components/projects/` | `ProjectCard`, `CatalogMetrics`, `ProjectFormDialog`, `DeleteProjectDialog`, `JoinProjectDialog`, `MembersDialog` |
| `components/workspace/` | `TaskDialog`, `TaskDetailDialog`, `ColumnDialog`, `ChatComposer` (WYSIWYG), `EmojiPicker`, `chat-rich-text`, `ChannelDialog`, `MeetingDialog`, `MeetingDetailDialog` |
| `pages/` | `AuthPage`, `ProjectsPage`, `KanbanPage`, `ChatPage`, `CalendarPage`, `ProjectPage` (Overview Analytics), `NotFoundPage` |
| `test/` | Vitest + React Testing Library cho routing, shell, auth/i18n, catalog, board/list, chat, calendar, overview/RBAC |

## Luồng điều hướng

```text
BrowserRouter → AuthProvider → I18nProvider → WorkspaceProvider
  /login, /register → AuthPage
  RequireAuth → AppShell → Outlet
    / → /projects → ProjectsPage
    /projects/:projectId → ProjectGuard
      board (?view=list) → KanbanPage
      chat (?channel=...) → ChatPage
      calendar           → CalendarPage
      overview           → ProjectPage (Analytics Dashboard)
```

- Vite dev server & Nginx đều proxy `/api/*` (bao gồm WebSocket `/api/v1/ws/...`) và `/health` sang Backend `8000`.
- Chi tiết đóng gói: [docker-compose.yml](../../docker-compose.yml), [backend README](../../backend/README.md), [frontend README](../../frontend/README.md).
