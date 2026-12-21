"""
Tác dụng của file: Kiểm thử bổ sung cho tầng lưu trữ SQLAlchemy (SQLite/PostgreSQL),
các API mở rộng (logout, đọc toàn bộ thông báo, sửa/xóa cột Kanban, quản lý thành viên, mã mời,
bảo mật DM, bộ lập lịch nhắc họp nền) và kiểm thử tích hợp FastAPI TestClient.
"""

from __future__ import annotations

import tempfile
from datetime import datetime
from pathlib import Path

from fastapi.testclient import TestClient

from app.db.persistence import SQLPersistenceBackend
from app.db.seed import seed_initial_data
from app.db.session import DatabaseStore
from app.pubsub.reminder_scheduler import scan_and_dispatch_upcoming_reminders
from tests.conftest import BackendTestCase


class TestPersistenceAndExtendedAPIs(BackendTestCase):
    """Kiểm thử bền vững CSDL SQLAlchemy, bảo mật DM, cột tùy chỉnh, RBAC và FastAPI ASGI."""

    def test_sqlalchemy_persistence_roundtrip(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            db_path = Path(tmpdir) / "roundtrip.db"
            backend = SQLPersistenceBackend(f"sqlite:///{db_path}", engine_label="sqlite")
            store1 = DatabaseStore(persistence=backend)
            seed_initial_data(store1)
            store1.persist()

            store2 = DatabaseStore(persistence=backend)
            loaded = backend.load_into_store(store2)
            self.assertTrue(loaded)
            self.assertEqual(len(store2.users), len(store1.users))
            self.assertEqual(len(store2.projects), len(store1.projects))
            self.assertEqual(len(store2.tasks), len(store1.tasks))
            self.assertEqual(len(store2.meetings), len(store1.meetings))

    def test_logout_and_mark_all_notifications_read(self) -> None:
        status, body = self.app.dispatch(
            "PATCH",
            "/api/v1/users/me/notifications/read-all",
            headers=self.owner_headers,
        )
        self.assertEqual(status, 200)
        self.assertGreaterEqual(body["markedCount"], 1)

        _, unread = self.app.dispatch(
            "GET",
            "/api/v1/users/me/notifications",
            query={"unread_only": "true"},
            headers=self.owner_headers,
        )
        self.assertEqual(len(unread), 0)

        out_status, out_body = self.app.dispatch(
            "POST",
            "/api/v1/auth/logout",
            headers=self.owner_headers,
        )
        self.assertEqual(out_status, 200)
        self.assertTrue(out_body["loggedOut"])
        self.assertFalse(self.store.users["user-hoang-long"].is_online)

    def test_custom_kanban_columns_and_done_metrics(self) -> None:
        # Thêm cột thứ 5 và xác nhận chỉ số hoàn thành không bị lệch khỏi cột 'done'
        add_status, col = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/columns",
            body={"title": "Triển khai Staging", "key": "staging", "accentColor": "purple"},
            headers=self.owner_headers,
        )
        self.assertEqual(add_status, 201)

        rename_status, renamed = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/columns/{col['id']}",
            body={"title": "Staging QA"},
            headers=self.owner_headers,
        )
        self.assertEqual(rename_status, 200)
        self.assertEqual(renamed["title"], "Staging QA")

        _, board = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            headers=self.owner_headers,
        )
        self.assertEqual(board["projectMetrics"]["completed_tasks"], 1)

        del_status, del_res = self.app.dispatch(
            "DELETE",
            f"/api/v1/projects/teamhub/columns/{col['id']}",
            headers=self.owner_headers,
        )
        self.assertEqual(del_status, 200)
        self.assertTrue(del_res["deleted"])

    def test_dm_privacy_dedup_and_deleted_edit_guard(self) -> None:
        # Tạo DM giữa Hoàng Long và Anh Tuấn
        dm_status, dm = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/chat/channels",
            body={
                "name": "DM Hoàng Long - Anh Tuấn",
                "isDirect": True,
                "participantIds": ["user-hoang-long", "user-anh-tuan"],
            },
            headers=self.owner_headers,
        )
        self.assertEqual(dm_status, 201)

        # Tạo lại cùng cặp DM phải trả về đúng kênh cũ (không trùng lặp)
        dm2_status, dm2 = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/chat/channels",
            body={
                "name": "DM trùng",
                "isDirect": True,
                "participantIds": ["user-anh-tuan", "user-hoang-long"],
            },
            headers=self.owner_headers,
        )
        self.assertEqual(dm2_status, 201)
        self.assertEqual(dm["id"], dm2["id"])

        # Đăng nhập tài khoản khác không nằm trong DM -> không được thấy DM này và bị chặn đọc tin nhắn DM
        _, login_phi = self.app.dispatch(
            "POST",
            "/api/v1/auth/login",
            body={"email": "phi.dt2417001@sis.hust.edu.vn", "password": "TeamHub@2026"},
        )
        phi_headers = {"Authorization": f"Bearer {login_phi['access_token']}"}
        _, phi_channels = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/chat/channels",
            headers=phi_headers,
        )
        self.assertFalse(any(ch["id"] == dm["id"] for ch in phi_channels["channels"]))

        phi_dm_msgs_status, _ = self.app.dispatch(
            "GET",
            f"/api/v1/projects/teamhub/chat/channels/{dm['id']}/messages",
            headers=phi_headers,
        )
        self.assertEqual(phi_dm_msgs_status, 403)

        # Gửi, xóa rồi cố sửa tin nhắn đã xóa phải trả về 422
        _, sent = self.app.dispatch(
            "POST",
            f"/api/v1/projects/teamhub/chat/channels/{dm['id']}/messages",
            body={"content": "Tin nhắn thử nghiệm"},
            headers=self.owner_headers,
        )
        del_status, deleted = self.app.dispatch(
            "DELETE",
            f"/api/v1/projects/teamhub/chat/messages/{sent['id']}",
            headers=self.owner_headers,
        )
        self.assertEqual(del_status, 200)
        self.assertTrue(deleted["isDeleted"])

        edit_status, _ = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/chat/messages/{sent['id']}",
            body={"content": "Cố sửa sau khi xóa"},
            headers=self.owner_headers,
        )
        self.assertEqual(edit_status, 422)

    def test_member_management_and_invite_regeneration(self) -> None:
        regen_status, regen = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/invite-code/regenerate",
            headers=self.owner_headers,
        )
        self.assertEqual(regen_status, 200)
        self.assertNotEqual(regen["inviteCode"], "INV-TEAMHUB-EC")

        # Xóa thành viên thường ra khỏi dự án
        rem_status, rem = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub/members/user-tuan-phi",
            headers=self.owner_headers,
        )
        self.assertEqual(rem_status, 200)
        self.assertTrue(rem["removed"])

        # Không được xóa Owner duy nhất
        owner_rem_status, _ = self.app.dispatch(
            "DELETE",
            "/api/v1/projects/teamhub/members/user-hoang-long",
            headers=self.owner_headers,
        )
        self.assertEqual(owner_rem_status, 403)

    def test_reminder_scheduler_dispatches_once_within_window(self) -> None:
        # Cuộc họp meet-201 bắt đầu 2024-05-20 09:00; kiểm tra tại 08:50 (trong cửa sổ 15 phút)
        now_sim = datetime(2024, 5, 20, 8, 50)
        count1 = scan_and_dispatch_upcoming_reminders(now=now_sim)
        count2 = scan_and_dispatch_upcoming_reminders(now=now_sim)
        self.assertEqual(count1, 1)
        self.assertEqual(count2, 0)

    def test_fastapi_native_http_and_websocket(self) -> None:
        assert self.app.native_app is not None
        client = TestClient(self.app.native_app)
        health = client.get("/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["storageEngine"], "memory")

        # WebSocket hợp lệ với JWT của thành viên dự án
        with client.websocket_connect(
            f"/api/v1/ws/projects/teamhub/chat?token={self.owner_token}"
        ) as ws:
            presence = ws.receive_json()
            self.assertEqual(presence["event"], "presence.updated")
            ws.send_json({"action": "ping"})
            self.assertEqual(ws.receive_json()["event"], "pong")

        # WebSocket thiếu token hoặc người không thuộc dự án phải bị từ chối kết nối
        _, outsider = self.app.dispatch(
            "POST",
            "/api/v1/auth/register",
            body={
                "email": "ws.outsider@sis.hust.edu.vn",
                "fullName": "WS Outsider",
                "password": "Password123!",
            },
        )
        with self.assertRaises(Exception):
            with client.websocket_connect("/api/v1/ws/projects/teamhub/chat"):
                pass
        with self.assertRaises(Exception):
            with client.websocket_connect(
                f"/api/v1/ws/projects/teamhub/chat?token={outsider['access_token']}"
            ):
                pass

    def test_reorder_kanban_columns_and_remap_tasks(self) -> None:
        _, initial_board = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            headers=self.owner_headers,
        )
        cols = initial_board["columns"]
        self.assertGreaterEqual(len(cols), 4)
        original_ids = [col["id"] for col in cols]
        done_tasks_before = {
            t["id"] for t in initial_board["items"] if t["column"] == cols[3]["position"]
        }

        # Di chuyển cột cuối (Done) lên đầu tiên
        reordered_ids = [original_ids[3], original_ids[0], original_ids[1], original_ids[2]]
        status, reordered_cols = self.app.dispatch(
            "PATCH",
            "/api/v1/projects/teamhub/columns/reorder",
            body={"columnIds": reordered_ids},
            headers=self.owner_headers,
        )
        self.assertEqual(status, 200)
        self.assertEqual([c["id"] for c in reordered_cols], reordered_ids)
        self.assertEqual([c["position"] for c in reordered_cols], [0, 1, 2, 3])

        # Kiểm tra task đi theo đúng cột mới và trạng thái hoàn thành không bị lệch
        _, updated_board = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            headers=self.owner_headers,
        )
        self.assertEqual([c["id"] for c in updated_board["columns"]], reordered_ids)
        done_tasks_after = {
            t["id"] for t in updated_board["items"] if t["column"] == 0
        }
        self.assertEqual(done_tasks_after, done_tasks_before)

        # Kiểm tra validate khi gửi thiếu cột
        bad_status, _ = self.app.dispatch(
            "PATCH",
            "/api/v1/projects/teamhub/columns/reorder",
            body={"columnIds": original_ids[:2]},
            headers=self.owner_headers,
        )
        self.assertEqual(bad_status, 422)
