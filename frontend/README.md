# TeamHub frontend

React 19 + TypeScript + Vite + Chakra UI v3 + TanStack Query. Kết nối Backend FastAPI (`/api/v1` & WebSocket) qua Vite/Nginx proxy.

## Setup và chạy

Xem [README gốc](../README.md#setup-va-chay-local) để cài dependency, chạy dev server, build và preview.

## Lệnh kiểm tra

Chạy trong thư mục `frontend`:

| Lệnh | Mục đích |
|---|---|
| `npm run lint` | ESLint TypeScript, React hooks |
| `npm run typecheck` | TypeScript strict |
| `npm test` | Vitest watch |
| `npm run test:run` | Chạy test một lần |
| `npm run theme:typegen` | Đồng bộ kiểu Chakra sau sửa theme |

## Quy ước

- Alias `@/` trỏ tới `src/`; test đặt trong `src/test`.
- Route mặc định `/projects` (bảo vệ bởi `RequireAuth`); chi tiết danh mục và RBAC xem [tài liệu danh mục](../docs/context/PROJECT_CATALOG.md).
- `/projects/:projectId/{board,chat,calendar,overview}` dùng cùng app shell.
- Chi tiết màn hình Kanban/Danh sách/Chat/Lịch/Tổng quan xem [workspace](../docs/context/WORKSPACE_SCREENS.md).
- Xem [kiến trúc](../docs/context/ARCHITECTURE.md), [design system](../docs/design/DESIGN.md) và [QA](../docs/testing/FRONTEND.md).
