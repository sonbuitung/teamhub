# TeamHub frontend

React + TypeScript + Vite + Chakra UI v3. Frontend demo, chưa có API/database.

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
- Route mặc định `/projects`; các ID demo và hành vi danh mục xem [tài liệu danh mục](../docs/context/PROJECT_CATALOG.md).
- `/projects/:projectId/{board,chat,calendar,overview}` dùng cùng app shell.
- Chat/Kanban/Danh sách/Lịch theo Stitch; nguồn, tái sinh JSX/CSS và giới hạn demo ở [workspace](../docs/context/WORKSPACE_SCREENS.md).
- Dữ liệu demo chỉnh sửa trong bộ nhớ của phiên, reset khi reload; điều hướng lưu trên URL.
- Xem [kiến trúc](../docs/context/ARCHITECTURE.md), [design system](../docs/design/DESIGN.md) và [QA](../docs/testing/FRONTEND.md).
