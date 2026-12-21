"""
Tác dụng của file: Kiểm thử đơn vị và tích hợp cho phân hệ 1 (Auth & Users) và phân hệ 2 (Workspaces & Projects).
Kiểm tra: đăng ký, đăng nhập Email/Google, JWT token, chuyển đổi ngôn ngữ VI/EN, lọc danh mục dự án,
CRUD dự án, tham gia nhóm bằng mã mời và phân quyền RBAC (Owner, Admin, Member).
"""

from __future__ import annotations

from tests.conftest import BackendTestCase


class TestAuthAndProjects(BackendTestCase):
    """Kiểm thử luồng xác thực người dùng, quản lý danh mục dự án và phân quyền thành viên."""

    def test_health_check_endpoint(self) -> None:
        status, body = self.app.dispatch("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["stats"]["projects"], 6)

    def test_register_login_and_profile_language_switch(self) -> None:
        # Đăng ký tài khoản mới
        status, reg_body = self.app.dispatch(
            "POST",
            "/api/v1/auth/register",
            body={
                "email": "son.bt2417021@sis.hust.edu.vn",
                "fullName": "Bùi Tùng Sơn",
                "password": "Password123!",
                "preferredLanguage": "vi",
            },
        )
        self.assertEqual(status, 201)
        self.assertIn("access_token", reg_body)
        self.assertEqual(reg_body["user"]["initials"], "BS")

        # Đăng ký trùng email phải trả về HTTP 409 Conflict
        dup_status, _ = self.app.dispatch(
            "POST",
            "/api/v1/auth/register",
            body={
                "email": "son.bt2417021@sis.hust.edu.vn",
                "fullName": "Bùi Tùng Sơn",
                "password": "Password123!",
            },
        )
        self.assertEqual(dup_status, 409)

        # Đăng nhập lại bằng email và mật khẩu
        login_status, login_body = self.app.dispatch(
            "POST",
            "/api/v1/auth/login",
            body={
                "email": "son.bt2417021@sis.hust.edu.vn",
                "password": "Password123!",
            },
        )
        self.assertEqual(login_status, 200)
        token = login_body["access_token"]
        auth_headers = {"Authorization": f"Bearer {token}"}

        # Cập nhật ngôn ngữ giao diện sang tiếng Anh ('en')
        patch_status, updated_user = self.app.dispatch(
            "PATCH",
            "/api/v1/users/me",
            body={"preferredLanguage": "en"},
            headers=auth_headers,
        )
        self.assertEqual(patch_status, 200)
        self.assertEqual(updated_user["preferred_language"], "en")

    def test_google_oauth_sign_in(self) -> None:
        status, body = self.app.dispatch(
            "POST",
            "/api/v1/auth/google",
            body={
                "email": "truong.tx2417061@sis.hust.edu.vn",
                "fullName": "Trần Xuân Trường",
                "googleIdToken": "google-oauth-token-2026",
            },
        )
        self.assertEqual(status, 200)
        self.assertEqual(body["user"]["full_name"], "Trần Xuân Trường")

    def test_project_catalog_filtering_and_crud(self) -> None:
        # Không có JWT token phải bị chặn 401
        unauth_status, _ = self.app.dispatch("GET", "/api/v1/projects")
        self.assertEqual(unauth_status, 401)

        # Mặc định trạng thái 'all' ẩn dự án archived, trả về 5 trên 6 dự án mẫu mà Owner tham gia
        status, catalog = self.app.dispatch(
            "GET",
            "/api/v1/projects",
            headers=self.owner_headers,
        )
        self.assertEqual(status, 200)
        self.assertEqual(catalog["total"], 5)
        self.assertEqual(catalog["metrics"]["totalProjects"], 5)
        self.assertEqual(catalog["items"][0]["currentUserRole"], "owner")

        # Lọc trạng thái 'paused' hiển thị cả dự án lưu trữ (Website Khoa KTPM)
        _, paused_catalog = self.app.dispatch(
            "GET",
            "/api/v1/projects",
            query={"status": "paused"},
            headers=self.owner_headers,
        )
        self.assertEqual(paused_catalog["total"], 1)
        self.assertEqual(paused_catalog["items"][0]["id"], "archive")

        # Tạo dự án mới
        create_status, created = self.app.dispatch(
            "POST",
            "/api/v1/projects",
            body={
                "name": "Hệ thống Phân tích BigData",
                "description": "Xử lý luồng dữ liệu Kafka và Spark Streaming.",
                "tag": "HK2 - 2024",
                "deadline": "30/06/2026",
            },
            headers=self.owner_headers,
        )
        self.assertEqual(create_status, 201)
        self.assertEqual(created["name"], "Hệ thống Phân tích BigData")
        self.assertEqual(created["currentUserRole"], "owner")
        self.assertTrue(created["inviteCode"].startswith("INV-"))

    def test_join_by_invite_code_and_rbac_enforcement(self) -> None:
        # Đăng ký tài khoản thành viên mới (chưa thuộc bất kỳ dự án nào)
        _, reg = self.app.dispatch(
            "POST",
            "/api/v1/auth/register",
            body={
                "email": "new.member@sis.hust.edu.vn",
                "fullName": "Nguyễn Thành Viên",
                "password": "Password123!",
            },
        )
        member_headers = {"Authorization": f"Bearer {reg['access_token']}"}

        # Tài khoản mới phải thấy 0 dự án và bị chặn 403 trên mọi phân hệ của dự án chưa tham gia
        list_status, empty_catalog = self.app.dispatch(
            "GET",
            "/api/v1/projects",
            query={"include_archived": "true"},
            headers=member_headers,
        )
        self.assertEqual(list_status, 200)
        self.assertEqual(empty_catalog["total"], 0)
        self.assertEqual(empty_catalog["items"], [])

        blocked_endpoints = [
            ("GET", "/api/v1/projects/teamhub"),
            ("GET", "/api/v1/projects/teamhub/members"),
            ("GET", "/api/v1/projects/teamhub/tasks"),
            ("GET", "/api/v1/projects/teamhub/columns"),
            ("GET", "/api/v1/projects/teamhub/chat/channels"),
            ("GET", "/api/v1/projects/teamhub/chat/channels/dev-team/messages"),
            ("GET", "/api/v1/projects/teamhub/meetings"),
            ("GET", "/api/v1/projects/teamhub/calendar"),
            ("GET", "/api/v1/projects/teamhub/meetings/meet-201/ics"),
            ("GET", "/api/v1/projects/teamhub/overview"),
        ]
        for method, path in blocked_endpoints:
            st, err = self.app.dispatch(method, path, headers=member_headers)
            self.assertEqual(st, 403, f"Expected 403 for {method} {path}, got {st}")
            self.assertEqual(err["error"], "PERMISSION_DENIED")

        # Tham gia dự án `teamhub` bằng mã mời INV-TEAMHUB-EC
        join_status, joined_proj = self.app.dispatch(
            "POST",
            "/api/v1/projects/join",
            body={"inviteCode": "INV-TEAMHUB-EC"},
            headers=member_headers,
        )
        self.assertEqual(join_status, 200)
        self.assertEqual(joined_proj["id"], "teamhub")
        self.assertEqual(joined_proj["currentUserRole"], "member")

        # Sau khi tham gia, chỉ nhìn thấy duy nhất `teamhub` và truy cập được bảng việc của nó
        _, after_join = self.app.dispatch("GET", "/api/v1/projects", headers=member_headers)
        self.assertEqual([p["id"] for p in after_join["items"]], ["teamhub"])

        tasks_status, _ = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            headers=member_headers,
        )
        self.assertEqual(tasks_status, 200)

        # Dự án khác chưa tham gia vẫn phải bị chặn 403
        other_status, _ = self.app.dispatch(
            "GET",
            "/api/v1/projects/smartlib/tasks",
            headers=member_headers,
        )
        self.assertEqual(other_status, 403)

        # Thành viên thường (member) bị chặn 403 khi xóa/sửa dự án, tạo cột Kanban hoặc hủy cuộc họp người khác tạo
        del_status, del_err = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub",
            headers=member_headers,
        )
        self.assertEqual(del_status, 403)
        self.assertEqual(del_err["error"], "PERMISSION_DENIED")

        col_status, _ = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/columns",
            body={"title": "Cột trái phép"},
            headers=member_headers,
        )
        self.assertEqual(col_status, 403)

        cancel_meeting_status, _ = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub/meetings/meet-201",
            headers=member_headers,
        )
        self.assertEqual(cancel_meeting_status, 403)

        # Admin có thể sửa dự án nhưng không được xóa dự án hoặc xóa Owner
        admin_patch_status, _ = self.app.dispatch(
            "PATCH",
            "/api/v1/projects/teamhub",
            body={"tag": "HK2 - Updated"},
            headers=self.admin_headers,
        )
        self.assertEqual(admin_patch_status, 200)

        admin_del_proj, _ = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub",
            headers=self.admin_headers,
        )
        self.assertEqual(admin_del_proj, 403)

        admin_del_owner, _ = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub/members/user-hoang-long",
            headers=self.admin_headers,
        )
        self.assertEqual(admin_del_owner, 403)
