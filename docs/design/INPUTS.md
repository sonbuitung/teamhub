# Input dùng chung

| Component trong `frontend/src/components/ui` | API / quy ước |
|---|---|
| `select-input.tsx` → `SelectInput` | `options: {label, value, disabled?}[]`, `value`, `onValueChange`; tìm không phân biệt hoa/dấu, Arrow/Enter/Escape; truyền `aria-label` hoặc đặt trong `Field.Root` có label |
| `date-time-picker.tsx` → `DatePicker` | Chakra DatePicker có lịch chọn ngày/tháng/năm; `value`, `onValueChange(string)` với `YYYY-MM-DD`; locale vi-VN, tuần bắt đầu thứ Hai; hỗ trợ min/max, disabled/readOnly, props Input và ref RHF |
| `date-time-picker.tsx` → `TimePicker` | Native `time`, giá trị `HH:mm`; giao diện chọn theo trình duyệt/thiết bị |
| `switcher.tsx` → `Switcher` | `label`, `checked`, `onCheckedChange(boolean)`, ref input; hỗ trợ disabled, invalid, defaultChecked |

- Select, date picker và switch dùng `Controller` của RHF; time picker dùng `register`.
- Lịch dùng positioner fixed trong dialog, không portal ra ngoài focus trap. Ngày giữ dạng ISO, không chuyển qua UTC/Date.
- Select chỉ lưu option đã chọn; text tìm kiếm không thay giá trị form. Danh sách fixed trong dialog, không portal ra ngoài focus trap.
- Style theo semantic token `shell.*`; hỗ trợ props để điều chỉnh kích thước.

## Áp dụng

| UI | Input |
|---|---|
| Danh mục | Select tìm học kỳ; date picker hạn dự án khi tạo/sửa |
| Tạo task | Select cột, ưu tiên, người thực hiện; date picker deadline |
| Đặt lịch | Date picker ngày; time picker bắt đầu/kết thúc, kiểm tra kết thúc sau bắt đầu trong cùng ngày; switch Google Meet |

Giới hạn lưu dữ liệu xem [danh mục](../context/PROJECT_CATALOG.md) và [workspace](../context/WORKSPACE_SCREENS.md).
