# Kiểm thử frontend

## QA Full-Stack 2026-12-12

| Kiểm tra | Kết quả |
|---|---|
| Backend | 17/17 pytest pass (auth, projects/RBAC, tasks/columns, chat/DM, calendar/PubSub/reminder, analytics, SQLAlchemy persistence, FastAPI TestClient + WebSocket) |
| Frontend Unit | 11/11 file, 49/49 Vitest pass (`auth-and-i18n`, `overview-and-rbac`, `live-features`, `catalog`, `routes`, `shell`, `workspace-screens`, `task-list`, `calendar`, `shared-inputs`, `design-system`) |
| Static/Build | `tsc -b` 0 lỗi, `eslint .` 0 lỗi/0 cảnh báo, `vite build` thành công |

## QA danh sách công việc 2026-10-25

| Kiểm tra | Kết quả |
|---|---|
| Nguồn | HTML/screenshot Stitch; screen và giới hạn ở [workspace](../context/WORKSPACE_SCREENS.md#che-do-danh-sach) |
| Unit | 4/4 danh sách pass; 6/6 workspace và 8/8 routing pass trong các lượt kiểm tra liên quan |
| Static/build | TypeScript strict, ESLint và Vite production build pass; Vite cảnh báo vendor UI chunk trên 500kB |
| Browser | Chrome qua computer-use/browser extension: 1920px, 1280px, 1024px, mobile 390×844; không có lỗi/warning console ứng dụng |
| Luồng | List → tạo vào Đang thực hiện → Kanban vẫn có task → List vẫn có task; unit kiểm tra thêm lọc/reset/empty state, checkbox và thu nhóm bằng bàn phím |
| Focus | Nút filter nền `rgb(24,32,47)`; title nền trong suốt, outline `rgb(245,158,11)`; nút tùy chọn hiện khi focus trong hàng |
| Clipping | Đã sửa cột checklist/CI-CD lấn hạn chót ở 1024px bằng grid có min-width; đo lại không có cell tràn. Mobile document width bằng viewport 390px |

- Sai khác có chủ đích: giữ sidebar chung của app; mobile dùng hàng gọn theo breakpoint nguồn, bổ sung wrap toolbar/header nhóm.
- Tiêu đề dài có ellipsis và title đầy đủ; không đo pixel diff tự động, chưa QA Safari/Firefox.
- Đã thêm generic font fallback trong script import để tránh flash serif trước khi font local tải xong.

## Date picker Chakra 2026-10-25

- Đổi date picker dùng chung sang Chakra DatePicker, cập nhật các form sang RHF Controller và test tích hợp hiện có.
- TypeScript strict và ESLint pass. Không chạy unit test hoặc QA trình duyệt trong lượt sửa nhỏ này theo yêu cầu; kết quả unit test bên dưới thuộc lượt trước.

## QA input dùng chung và animation 2026-10-25

| Kiểm tra | Kết quả |
|---|---|
| Input mới | 3/3 pass: tìm kiếm/chọn bằng bàn phím/Escape, RHF date/time/switch, validate giờ họp |
| Suite đầy đủ | 33/34 pass; test sửa/xóa dự án timeout 5s. Chạy lại riêng nhóm danh mục với timeout 15s: 4/4 pass |
| Static/build | TypeScript strict, ESLint, Vite production build pass |
| UI trực tiếp | Computer-use khởi tạo và mở URL local, nhưng dừng khi capture vì không xác định URL Chrome đủ tin cậy để thực thi policy; chưa xác nhận bố cục/animation trực quan |

API và vị trí sử dụng xem [input dùng chung](../design/INPUTS.md); thông số animation xem [design](../design/DESIGN.md).

## Tự động

Vitest + React Testing Library + user-event, jsdom cho unit test; browser QA có thể dùng Playwright khi computer-use không khởi tạo được.

| Nhóm | Kiểm tra |
|---|---|
| Routing | Root/project redirect, mở dự án, active nav, breadcrumb |
| Project switcher | Chọn bằng bàn phím, giữ mục hiện tại |
| Recovery | URL/project không tồn tại có link về danh mục |
| Mobile drawer | Mở, Escape, chọn link, khôi phục focus |
| Design system | Token chuẩn, invalid/disabled, nút mẫu, menu, drawer |
| App shell Stitch | Ctrl/Cmd+K, tìm dự án/không kết quả/Escape, dialog preview, kênh chat, thu/mở sidebar bằng bàn phím, giữ trạng thái khi chuyển dự án, focus active nav ở bốn trang |
| Danh mục | Selector Tất cả dự án, filter trạng thái/tag/search, grid/list, RHF+Zod validation, tạo-route mới, đổi tên, hủy/xác nhận xóa |
| Lịch | Tooltip đủ nội dung khi hover/focus, Enter mở chi tiết; form đặt lịch validate tiêu đề và hủy; đổi project giữ route lịch |

## QA lịch 2026-10-25

- Đối chiếu HTML/screenshot Stitch của screen trong [workspace](../context/WORKSPACE_SCREENS.md).
- Browser extension: desktop, mobile 390×844, card gọn, tooltip focus, mở/hủy form; mobile document width = viewport 390px.
- Computer-use đã khởi tạo nhưng dừng do không xác định được URL Chrome; dùng browser extension để hoàn tất QA.
- Typecheck, production build và lint pass. Suite cũ 30 test pass, một assertion route cần chờ navigation đã sửa; chạy lại lịch/routing 10/10 pass.
- Dữ liệu/form hiện là demo; giới hạn ở [workspace](../context/WORKSPACE_SCREENS.md).

Chạy lệnh theo [README frontend](../../frontend/README.md). jsdom không thay thế kiểm tra layout thực.

Kết quả 2026-10-24 sau dựng danh mục Stitch: 23/23 test pass; lint, typecheck, production build pass. Production build loại trang design system; font Vietnamese và Material Symbols được bundle.

Máy thiếu bộ nhớ khi chạy nhiều Node process đồng thời. Đã chạy thành công tuần tự với `node --max-old-space-size=384 node_modules/vitest/vitest.mjs run --maxWorkers=1 --no-file-parallelism`; lint, tsc và Vite build cũng dùng giới hạn heap 384MB.

Nếu Vite/Rolldown thiếu bộ nhớ khi build song song với test, chạy riêng build với `RAYON_NUM_THREADS=2`; lượt build cuối đã pass với cấu hình này.

## QA browser

| Viewport | Checklist |
|---|---|
| 1440px | Sidebar 288px, header, logo/font, mở dự án, active nav |
| 1024px | Rail 72px, tooltip, bộ chọn dự án |
| 390px | Drawer, Escape, chọn link đóng drawer, focus, không tràn ngang |
| Mọi kích thước | Reload deep link, nội dung tiếng Việt, cuộn, trang 404 |

## QA sau khi sửa app shell

Chrome local, skill computer-use qua `@oai/sky`; đối chiếu HTML và screenshot tải bằng MCP Stitch. Đây là kiểm tra trực quan, chưa đo sai khác từng pixel.

| Kích thước | Kết quả |
|---|---|
| Desktop 1536px và giả lập 1440×844 | Sidebar mở rộng, logo text, nhóm điều hướng, header; kiểm tra danh mục, Kanban, Chat |
| Giả lập 1024×844 | Rail, active nav và header nằm trong viewport |
| Giả lập 390×844 | Header thu gọn, drawer mở bằng hamburger, Escape đóng, nội dung không thấy tràn ngang |

Sau yêu cầu đồng bộ: Chat và Lịch dùng style chung như Kanban theo [design](../design/DESIGN.md#app-shell-theo-stitch), thay thế các biến thể riêng đã QA trước đó. Kiểm tra trực tiếp trên Chrome: mở/thu sidebar, chuyển Lịch → Chat vẫn giữ trạng thái; active Lịch nền amber như các mục khác.

QA bằng Tab còn phát hiện nền trắng từ recipe Chakra khi focus mục chưa chọn; đã ghi đè focus nền tối/chữ sáng và giữ amber cho mục active. Nút sidebar cũng ghi đè `_expanded` để không nhận nền trắng mặc định.

## QA danh mục Stitch

| Kiểm tra | Kết quả |
|---|---|
| Desktop 1920px | Stats, filter, card, local avatar, menu all-projects và form tạo dự án đã xem trực tiếp bằng computer-use |
| 1280×800 | Đối chiếu bố cục với source screenshot: grid 3 cột, toolbar wrap, font, badge, thông tin card và tiến độ |
| 390×800 | Header/drawer trigger gọn; heading và actions xếp dọc; metrics 2 cột; filter wrap trong viewport |

Đã sửa sai khác phát hiện trong QA: min-width mặc định của Chakra Button làm tên card xuống dòng; chiều cao icon button/CTA; màu menu; palette semantic của portal; focus input. Hành vi và giới hạn dữ liệu xem [danh mục](../context/PROJECT_CATALOG.md).

- Đã sửa lỗi hover đè nền active amber phát hiện khi QA Chat.
- Focus trả về và link đóng drawer được xác nhận bằng unit test; không dựa vào focused_element của Chrome UIA vì trường này trả thanh địa chỉ dù thao tác trong trang.
- Trạng thái mới nhất của Chat/Kanban xem mục bên dưới; Lịch/Tổng quan vẫn là placeholder.

## QA Chat va Kanban

2026-10-25. Phạm vi/hành vi giới hạn: [Chat/Kanban](../context/WORKSPACE_SCREENS.md).

| Kiểm tra | Kết quả |
|---|---|
| Unit test | 28/28 pass; gồm sáu test mới về lọc/reset, validate/tạo thẻ đúng cột, header tạo mới, gửi tin/newline, chọn kênh/mở Kanban, cách ly project |
| Static/build | ESLint, TypeScript strict và Vite production build pass; heap 384MB, `RAYON_NUM_THREADS=2` |
| Desktop | 1280×1129 Kanban; 1280×1024 Chat; đối chiếu screenshot và HTML từ MCP Stitch |
| Mobile | 390×844: header/drawer trigger, kênh ngang, khung Chat và composer trong viewport; Kanban cuộn ngang trong vùng bảng |
| Browser flow | Chat gửi `QA tin nhắn` bằng Enter, tin hiện trong log; Kanban header → modal → tạo `QA Task Auth` → hiện thẻ mới |
| Console | Không có lỗi/warning ứng dụng ở lượt cuối; lần mở đầu có favicon.ico 404 |
| Công cụ | computer-use và CUA đều lỗi `failed to write kernel assets: The system cannot find the path specified`; Browser plugin không có. Dùng Playwright CLI fallback, Chrome local |

| Sai khác phát hiện | Xử lý |
|---|---|
| Padding/breadcrumb từ trang placeholder | Canvas toàn chiều rộng, breadcrumb theo nguồn trong Kanban |
| Toggle sidebar đẩy lệch ô tìm kiếm | Đã thay bằng nút tròn luôn hiện ở đường biên; xem QA sidebar bên dưới |
| Scrollbar chiếm 15px, toolbar wrap khác ảnh nguồn | Ẩn scrollbar trên hai canvas và document chứa canvas |
| Local Jakarta có weight 500, nguồn Google chỉ tải 600/700/800 | Title card weight 600 giống fallback thực tế của nguồn |
| Composer lệch chiều cao; footer/sidebar Chat khác nguồn | Chỉnh spacing, palette, bo góc và font theo biến thể Chat |
| Một URL avatar trả HTTP 400 | Dùng avatar local có sẵn; chưa đạt đồng nhất toàn bộ asset |

Ảnh mới nhất nằm ở `output/playwright/{chat,board}-desktop-final.png`; ảnh mobile và tương tác cùng thư mục. Chưa đo pixel diff tự động, chưa kiểm tra Safari/Firefox. Dữ liệu và nội dung mẫu theo tài liệu phạm vi, không xác nhận tính năng backend/realtime.

## QA sidebar on dinh

2026-10-25. Nguyên nhân nhảy layout: Chat đặt ô chọn dự án 56px, đổi padding, font và cỡ chữ so với các tab khác. Đã dùng kích thước chung theo [design](../design/DESIGN.md#app-shell-theo-stitch).

| Kiểm tra | Kết quả |
|---|---|
| Vitest | 17/17 shell + routing pass; có kiểm tra đổi bốn mục giữ kích thước, toggle bằng Enter/Space, icon theo trạng thái và giữ trạng thái khi đổi project |
| Static | TypeScript strict và ESLint pass |
| Chrome 1440×900 | Kanban → Chat → Lịch → Tổng quan → Kanban: rộng 288px, picker 48px, nav 44px, font Inter 13px ở mọi mục |
| Toggle | Nút 32×32px; tâm khi mở `(288,450)`, khi thu `(72,450)`; chuyển Chat vẫn giữ rail 72px; mở lại về 288px |
| Công cụ | computer-use tiếp tục lỗi khởi tạo kernel assets; dùng Playwright CLI fallback như lượt QA trước |

Ảnh: `output/playwright/sidebar-expanded.png`, `sidebar-collapsed.png`, `sidebar-chat-expanded.png`. Script đo: `output/playwright/sidebar-qa.js`. Mobile drawer được kiểm tra bằng unit test, không thay luồng tương tác.
