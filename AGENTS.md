# Project guidline

## Tổng quan 

Đây là project TeamHub - nền tảng hỗ quản lý công việc nhóm, bao gồm quản lý project, quản lý task, chat và meeting. Project hướng tới một website hoàn chỉnh gồm frontend, backend, sql database.

## Tech stack

- Frontend: React Typescript
- Backend: FastAPI
- Database: PostgreSQL
- Cache: Redis

### Thư viện hỗ trợ

#### Frontend

Mục đích | Thư viện |
|---|---|
UI | Chakra UI |
Drag drop | Dnd kit|
Server state | TanStack query |
Form | react-hook-form + Zod |
Testing | Viest + react testing library|

#### Backend

Mục đích | Thư viện |
|---|---|

## Nguyên tắc Code

- Trước khi code, phải làm: xác định phần sẽ bị ảnh hưởng trong code base, vào `docs\` đọc tài liệu dự án liên quan đến các phần đó để lấy ngữ cảnh, băt đầu đọc từ [Document index](docs\INDEX.md).
- Luôn viết Unit Test đi cùng mỗi tính năng.
- Luôn viết comment đầu mỗi file, trước các hàm phức tạp.
- Viết mới hay sửa code đều không được để hàm mồ côi, biến không dùng đến, giữ code base clean, dễ bảo trì.
- Duy trì một cách đặt tên biến, hàm consistent xuyên suốt trong mỗi module code (frontend/backend).
- Code chạy được thôi chưa đủ, tối ưu ngay từ lần đầu code, tránh phải sửa lỗi hiệu năng sau này. (Ví dụ: các tính năng dra,drop không được gây framedrop, form dùng react-hook-form để quản lý field ngay từ đầu thay vì dùng React state).
- Frontend dùng thư viện Chakra UI nên khi code frontend, dùng các skills: `Chakra UI Builder` khi xây UI mới và `Chakra UI Refactor` khi sửa.
- Sau khi code, cập nhật docs nếu cần.

## Testing 

- Đánh giá mức độ cần thiết chạy test dựa trên độ phức tạp của tính năng vừa implement, nếu đơn giản (ví dụ chỉnh nhẹ UI) có thể yêu cầu mình tự manual test.
- Sau các session code tính năng mới, sửa code phức tạp, luôn chạy các test liên quan
- Với các session code UI phức tạp, dùng skill `computer-use` để QA trực tiếp UI qua browser

## Plan mode

- Viết plan cực kỳ súc tích, bỏ qua tính đúng đắn của ngữ pháp để tăng độ súc tích cho plan.
- Cuối mỗi plan, cho mình một danh sách các câu hỏi chưa được xác nhận, nếu có.

## Documentation

- Sau mỗi thay đổi, cập nhật lại các file docs liên quan.
- Các file docs phải súc tích dễ hiểu cho cả người và AI agents
- TUYỆT ĐỐI TRÁNH: lặp nội dung dữa các file (sử dụng tham chiếu thay thế); viết docs dưới dạng các block of text dài, sử dụng bảng biểu, map hoặc các cách viết khác 



