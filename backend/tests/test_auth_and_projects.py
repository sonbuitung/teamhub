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
        # Mặc định trạng thái 'all' ẩn dự án archived, trả về 5 trên 6 dự án mẫu
        status, catalog = self.app.dispatch("GET", "/api/v1/projects")
        self.assertEqual(status, 200)
        self.assertEqual(catalog["total"], 5)
        self.assertEqual(catalog["metrics"]["totalProjects"], 5)

        # Lọc trạng thái 'paused' hiển thị cả dự án lưu trữ (Website Khoa KTPM)
        _, paused_catalog = self.app.dispatch(
            "GET",
            "/api/v1/projects",
            query={"status": "paused"},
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
        )
        self.assertEqual(create_status, 201)
        self.assertEqual(created["name"], "Hệ thống Phân tích BigData")
        self.assertTrue(created["inviteCode"].startswith("INV-"))

    def test_join_by_invite_code_and_rbac_enforcement(self) -> None:
        # Đăng ký tài khoản thành viên mới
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

        # Tham gia dự án `teamhub` bằng mã mời INV-TEAMHUB-EC
        join_status, joined_proj = self.app.dispatch(
            "POST",
            "/api/v1/projects/join",
            body={"inviteCode": "INV-TEAMHUB-EC"},
            headers=member_headers,
        )
        self.assertEqual(join_status, 200)
        self.assertEqual(joined_proj["id"], "teamhub")

        # Thành viên thường (member) cố gắng xóa dự án phải bị chặn với lỗi 403 Permission Denied
        del_status, del_err = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub",
            headers=member_headers,
        )
        self.assertEqual(del_status, 403)
        self.assertEqual(del_err["error"], "PERMISSION_DENIED")
