"""
Tác dụng của file: Cung cấp Giao diện Bảng Điều Khiển trên Terminal (Interactive CLI Menu) cho Backend TeamHub.
Cho phép người dùng test tay trực tiếp toàn bộ 6 phân hệ (Đăng nhập, Dự án, Kanban, Chat, Lịch họp Pub/Sub, Thống kê)
ngay trong cửa sổ Terminal bằng cách gõ phím số (1..14) và nhập dữ liệu từng bước mà không cần mở trình duyệt.
"""

from __future__ import annotations

import json
import sys
from typing import Any

from app.main import teamhub_app


def _print_banner() -> None:
    print("\n" + "=" * 72)
    print("   TEAMHUB BACKEND — GIAO DIỆN TEST TAY TRÊN TERMINAL (CLI MENU)")
    print("=" * 72)


def _print_menu(current_user_label: str) -> None:
    print(f"\n[Tài khoản đang thao tác: {current_user_label}]")
    print("-" * 72)
    print("  --- PHÂN HỆ 1: NGƯỜI DÙNG & XÁC THỰC ---")
    print("   1. Đăng nhập tài khoản (Email & Mật khẩu)")
    print("   2. Đăng ký tài khoản mới")
    print("   3. Xem hộp thư thông báo (Publish/Subscribe Notifications)")
    print("  --- PHÂN HỆ 2: DANH MỤC DỰ ÁN & PHÂN QUYỀN ---")
    print("   4. Xem & Lọc danh sách Dự án (kèm 4 chỉ số thống kê)")
    print("   5. Tạo Dự án mới")
    print("   6. Tham gia Dự án bằng Mã mời (Invitation Code)")
    print("  --- PHÂN HỆ 3: BẢNG CÔNG VIỆC KANBAN & DANH SÁCH ---")
    print("   7. Xem bảng công việc Kanban của dự án")
    print("   8. Thêm công việc (Task) mới vào bảng Kanban")
    print("   9. Kéo thả / Chuyển công việc sang cột trạng thái khác")
    print("  10. Thêm bình luận vào một công việc")
    print("  --- PHÂN HỆ 4: CHAT NHÓM ---")
    print("  11. Xem danh sách kênh & Lịch sử tin nhắn Chat")
    print("  12. Gửi tin nhắn mới vào kênh Chat")
    print("  --- PHÂN HỆ 5: LỊCH BIỂU & CUỘC HỌP (PUBLISH/SUBSCRIBE) ---")
    print("  13. Đặt lịch họp mới (Tự sinh Google Meet + Phát thông báo Pub/Sub + Email .ics)")
    print("  14. Xem Lịch biểu chung (Gộp cả Công việc & Cuộc họp) + Xuất tệp lịch .ics")
    print("  --- PHÂN HỆ 6: TỔNG QUAN & THỐNG KÊ TIẾN ĐỘ ---")
    print("  15. Xem Báo cáo Thống kê Tiến độ, Công việc quá hạn & Đóng góp thành viên")
    print("-" * 72)
    print("   0. Thoát chương trình")
    print("-" * 72)


def _pretty_print(status_code: int, payload: Any) -> None:
    print(f"\n>>> [HTTP {status_code}] Kết quả trả về:")
    if isinstance(payload, str):
        print(payload)
    else:
        print(json.dumps(payload, ensure_ascii=False, indent=2))


# Vòng lặp điều khiển menu tương tác trên Terminal để người dùng chọn và nhập dữ liệu test tay từng tính năng
def run_interactive_cli() -> None:
    auth_token: str | None = None
    current_user_label = "Hoàng Long (long.hoang@sis.hust.edu.vn - Mặc định)"

    def _headers() -> dict[str, str]:
        return {"Authorization": f"Bearer {auth_token}"} if auth_token else {}

    # Hiển thị danh sách dự án đang có và hỗ trợ tạo nhanh dự án nếu người dùng nhập một mã dự án mới chưa tồn tại
    def _prompt_project_id() -> str:
        _, catalog = teamhub_app.dispatch("GET", "/api/v1/projects", query={"include_archived": True})
        items = catalog.get("items", []) if isinstance(catalog, dict) else []
        available = ", ".join(f"{p['id']} ({p['name']})" for p in items)
        print(f"  [Các dự án hiện có: {available}]")
        raw_pid = input("  Nhập mã hoặc tên dự án (Enter = teamhub): ").strip() or "teamhub"

        check_status, detail = teamhub_app.dispatch("GET", f"/api/v1/projects/{raw_pid}")
        if check_status == 200 and isinstance(detail, dict):
            return str(detail["id"])

        # Thử tìm theo mã code hoặc tên dự án
        for p in items:
            if raw_pid.lower() in {str(p["id"]).lower(), str(p["code"]).lower(), str(p["name"]).lower()}:
                return str(p["id"])

        ans = input(
            f"  💡 Dự án '{raw_pid}' chưa có trong danh sách. "
            f"Bạn có muốn khởi tạo luôn dự án '{raw_pid}' để thêm dữ liệu vào không? (Y/n, Enter = Có): "
        ).strip().lower()
        if ans in {"", "y", "yes", "c", "co"}:
            c_status, created = teamhub_app.dispatch(
                "POST",
                "/api/v1/projects",
                body={
                    "name": raw_pid,
                    "description": f"Dự án {raw_pid} được khởi tạo nhanh từ CLI",
                    "tag": "HK2 - 2024",
                },
                headers=_headers(),
            )
            if c_status == 201 and isinstance(created, dict):
                print(f"  ✅ Đã tạo dự án mới '{created['name']}' (ID: {created['id']})!")
                return str(created["id"])
        return raw_pid

    _print_banner()

    while True:
        _print_menu(current_user_label)
        try:
            choice = input("👉 Nhập số chức năng muốn test (0-15): ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nĐã thoát giao diện test Terminal.")
            break

        if choice == "0":
            print("Đã thoát giao diện test Terminal. Hẹn gặp lại!")
            break

        elif choice == "1":
            email = input("  Nhập email (Enter để dùng long.hoang@sis.hust.edu.vn): ").strip() or "long.hoang@sis.hust.edu.vn"
            password = input("  Nhập mật khẩu (Enter để dùng TeamHub@2026): ").strip() or "TeamHub@2026"
            status, res = teamhub_app.dispatch(
                "POST",
                "/api/v1/auth/login",
                body={"email": email, "password": password},
            )
            if status == 200 and isinstance(res, dict) and "access_token" in res:
                auth_token = res["access_token"]
                user = res["user"]
                current_user_label = f"{user['full_name']} ({user['email']})"
            _pretty_print(status, res)

        elif choice == "2":
            email = input("  Nhập email đăng ký mới: ").strip()
            full_name = input("  Nhập họ và tên: ").strip()
            password = input("  Nhập mật khẩu (>= 6 ký tự): ").strip()
            lang = input("  Ngôn ngữ ('vi' hoặc 'en', mặc định 'vi'): ").strip() or "vi"
            status, res = teamhub_app.dispatch(
                "POST",
                "/api/v1/auth/register",
                body={
                    "email": email,
                    "fullName": full_name,
                    "password": password,
                    "preferredLanguage": lang,
                },
            )
            if status == 201 and isinstance(res, dict) and "access_token" in res:
                auth_token = res["access_token"]
                user = res["user"]
                current_user_label = f"{user['full_name']} ({user['email']})"
            _pretty_print(status, res)

        elif choice == "3":
            status, res = teamhub_app.dispatch(
                "GET",
                "/api/v1/users/me/notifications",
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "4":
            search = input("  Từ khóa tìm kiếm (Enter để bỏ qua): ").strip()
            status_filter = input("  Lọc trạng thái (all / active / done / paused, Enter = all): ").strip() or "all"
            status, res = teamhub_app.dispatch(
                "GET",
                "/api/v1/projects",
                query={"search": search, "status": status_filter},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "5":
            name = input("  Nhập tên dự án mới: ").strip()
            desc = input("  Nhập mô tả dự án: ").strip()
            tag = input("  Nhập nhãn học kỳ (Enter = HK2 - 2024): ").strip() or "HK2 - 2024"
            deadline = input("  Nhập hạn chót (Enter = 30/06/2026): ").strip() or "30/06/2026"
            status, res = teamhub_app.dispatch(
                "POST",
                "/api/v1/projects",
                body={"name": name, "description": desc, "tag": tag, "deadline": deadline},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "6":
            code = input("  Nhập mã mời dự án (ví dụ INV-TEAMHUB-EC hoặc INV-SMARTLIB-SL): ").strip()
            status, res = teamhub_app.dispatch(
                "POST",
                "/api/v1/projects/join",
                body={"inviteCode": code},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "7":
            pid = _prompt_project_id()
            search = input("  Từ khóa lọc công việc (Enter để xem tất cả): ").strip()
            status, res = teamhub_app.dispatch(
                "GET",
                f"/api/v1/projects/{pid}/tasks",
                query={"search": search},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "8":
            pid = _prompt_project_id()
            title = input("  Nhập tiêu đề công việc mới: ").strip()
            desc = input("  Nhập mô tả chi tiết: ").strip()
            col = input("  Chọn cột (0=To Do, 1=In Progress, 2=Review, 3=Done; Enter=0): ").strip() or "0"
            prio = input("  Mức độ ưu tiên (low / medium / high; Enter=high): ").strip() or "high"
            assignee = input("  Người thực hiện (Enter = Lã Thanh Tùng): ").strip() or "Lã Thanh Tùng"
            deadline = input("  Hạn hoàn thành YYYY-MM-DD (Enter = 2024-05-28): ").strip() or "2024-05-28"
            status, res = teamhub_app.dispatch(
                "POST",
                f"/api/v1/projects/{pid}/tasks",
                body={
                    "title": title,
                    "description": desc,
                    "column": int(col) if col.isdigit() else 0,
                    "priority": prio,
                    "assignee": assignee,
                    "deadline": deadline,
                },
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "9":
            pid = _prompt_project_id()
            tid = input("  Nhập ID công việc cần chuyển cột (Enter = task-ec-101): ").strip() or "task-ec-101"
            target_col = input("  Nhập cột đích muốn chuyển tới (0=To Do, 1=In Progress, 2=Review, 3=Done): ").strip() or "3"
            status, res = teamhub_app.dispatch(
                "PATCH",
                f"/api/v1/projects/{pid}/tasks/{tid}/move",
                body={"targetColumn": int(target_col) if target_col.isdigit() else 3, "targetPosition": 0},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "10":
            pid = _prompt_project_id()
            tid = input("  Nhập ID công việc (Enter = task-ec-102): ").strip() or "task-ec-102"
            content = input("  Nhập nội dung bình luận: ").strip()
            status, res = teamhub_app.dispatch(
                "POST",
                f"/api/v1/projects/{pid}/tasks/{tid}/comments",
                body={"content": content},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "11":
            pid = _prompt_project_id()
            ch = input("  Nhập tên kênh chat (dev-team / general / ui-ux-design; Enter = dev-team): ").strip() or "dev-team"
            status, res = teamhub_app.dispatch(
                "GET",
                f"/api/v1/projects/{pid}/chat/channels/{ch}/messages",
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "12":
            pid = _prompt_project_id()
            ch = input("  Nhập tên kênh chat (Enter = dev-team): ").strip() or "dev-team"
            content = input("  Nhập nội dung tin nhắn cần gửi: ").strip()
            status, res = teamhub_app.dispatch(
                "POST",
                f"/api/v1/projects/{pid}/chat/channels/{ch}/messages",
                body={"content": content},
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "13":
            pid = _prompt_project_id()
            title = input("  Nhập tiêu đề cuộc họp mới: ").strip() or "Họp Sprint Review Nhóm 05"
            date = input("  Ngày họp YYYY-MM-DD (Enter = 2024-05-25): ").strip() or "2024-05-25"
            start_t = input("  Giờ bắt đầu HH:MM (Enter = 09:00): ").strip() or "09:00"
            end_t = input("  Giờ kết thúc HH:MM (Enter = 10:30): ").strip() or "10:30"
            status, res = teamhub_app.dispatch(
                "POST",
                f"/api/v1/projects/{pid}/meetings",
                body={
                    "title": title,
                    "date": date,
                    "time": start_t,
                    "endTime": end_t,
                    "category": "Họp Daily / Sprint",
                    "meet": True,
                },
                headers=_headers(),
            )
            _pretty_print(status, res)
            print("💡 Sự kiện `meeting.created` đã được phát qua Pub/Sub! Bạn có thể chọn số 3 để xem thông báo mới.")

        elif choice == "14":
            pid = _prompt_project_id()
            status, res = teamhub_app.dispatch(
                "GET",
                f"/api/v1/projects/{pid}/calendar",
                headers=_headers(),
            )
            _pretty_print(status, res)

        elif choice == "15":
            pid = _prompt_project_id()
            status, res = teamhub_app.dispatch(
                "GET",
                f"/api/v1/projects/{pid}/overview",
                query={"reference_date": "2024-05-23"},
                headers=_headers(),
            )
            _pretty_print(status, res)

        else:
            print("⚠️ Lựa chọn không hợp lệ, vui lòng nhập số từ 0 đến 15.")

        try:
            input("\n(Nhấn phím Enter để quay lại Menu chính...)")
        except (EOFError, KeyboardInterrupt):
            print("\nĐã thoát giao diện test Terminal.")
            break


if __name__ == "__main__":
    run_interactive_cli()
