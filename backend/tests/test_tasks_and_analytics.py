"""
Tác dụng của file: Kiểm thử đơn vị và tích hợp cho phân hệ 3 (Kanban & Task List) và phân hệ 6 (Analytics & Progress Statistics).
Kiểm tra: tạo công việc, lọc từ khóa, kéo thả công việc giữa các cột Kanban, bình luận công việc
và tổng hợp báo cáo thống kê tiến độ dự án (số task theo trạng thái, quá hạn, đóng góp thành viên).
"""

from __future__ import annotations

import base64

from tests.conftest import BackendTestCase


class TestTasksAndAnalytics(BackendTestCase):
    """Kiểm thử nghiệp vụ bảng công việc Kanban, kéo thả cột và báo cáo thống kê tiến độ."""

    def test_create_filter_move_and_comment_task(self) -> None:
        # Lấy danh sách công việc ban đầu của dự án `teamhub`
        status, board = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            headers=self.owner_headers,
        )
        self.assertEqual(status, 200)
        self.assertEqual(board["total"], 4)
        self.assertEqual(len(board["columns"]), 4)

        # Tạo một công việc mới ở cột 0 (To Do)
        create_status, new_task = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/tasks",
            body={
                "title": "Tích hợp thông báo đẩy Firebase Cloud Messaging",
                "description": "Gửi push notification khi có lời mời họp mới.",
                "column": 0,
                "priority": "high",
                "assignee": "Lã Thanh Tùng",
                "deadline": "2024-05-29",
                "labels": ["Mobile", "Firebase"],
            },
            headers=self.owner_headers,
        )
        self.assertEqual(create_status, 201)
        task_id = new_task["id"]
        self.assertFalse(new_task["isCompleted"])

        # Kéo thả công việc sang cột 3 (Hoàn thành / Done) -> tự động cập nhật isCompleted = True
        move_status, moved_task = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/tasks/{task_id}/move",
            body={"targetColumn": 3, "targetPosition": 0},
            headers=self.owner_headers,
        )
        self.assertEqual(move_status, 200)
        self.assertEqual(moved_task["column"], 3)
        self.assertTrue(moved_task["isCompleted"])

        # Thêm bình luận vào công việc
        comment_status, comment = self.app.dispatch(
            "POST",
            f"/api/v1/projects/teamhub/tasks/{task_id}/comments",
            body={"content": "Đã hoàn thành cấu hình FCM certificate cho cả iOS và Android."},
            headers=self.owner_headers,
        )
        self.assertEqual(comment_status, 201)
        self.assertIn("FCM certificate", comment["content"])

        # Lọc công việc theo từ khóa 'Firebase'
        _, filtered = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks",
            query={"search": "Firebase"},
            headers=self.owner_headers,
        )
        self.assertEqual(filtered["total"], 1)
        self.assertEqual(filtered["items"][0]["id"], task_id)

    def test_project_overview_and_progress_analytics(self) -> None:
        # Kiểm tra báo cáo thống kê với ngày tham chiếu 2024-05-23 (có 1 task hạn 2024-05-22 chưa hoàn thành -> quá hạn)
        status, report = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/overview",
            query={"reference_date": "2024-05-23"},
            headers=self.owner_headers,
        )
        self.assertEqual(status, 200)
        self.assertEqual(report["total_tasks"], 4)
        self.assertEqual(report["completed_tasks"], 1)
        self.assertEqual(report["overdue_tasks_count"], 1)
        self.assertEqual(report["overdue_tasks"][0]["id"], "task-ec-101")
        self.assertEqual(len(report["status_breakdown"]), 4)
        self.assertGreaterEqual(len(report["member_contributions"]), 5)

    def test_subtasks_attachments_activities_and_wip_limit(self) -> None:
        # 1. Tạo cột Kanban kèm giới hạn WIP = 2 và kiểm tra lỗi giá trị không hợp lệ
        bad_wip_status, _ = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/columns",
            body={"title": "Invalid WIP", "wipLimit": 150},
            headers=self.owner_headers,
        )
        self.assertEqual(bad_wip_status, 422)

        col_status, created_col = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/columns",
            body={"title": "Kiểm thử WIP", "accentColor": "#f43f5e", "wipLimit": 2},
            headers=self.owner_headers,
        )
        self.assertEqual(col_status, 201)
        self.assertEqual(created_col["wip_limit"], 2)

        upd_col_status, updated_col = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/columns/{created_col['id']}",
            body={"wipLimit": None},
            headers=self.owner_headers,
        )
        self.assertEqual(upd_col_status, 200)
        self.assertIsNone(updated_col["wip_limit"])

        # 2. Thêm, đánh dấu hoàn thành và xóa công việc con (subtasks) trên task-ec-102
        add_sub_status, task_after_add = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/tasks/task-ec-102/subtasks",
            body={"title": "Kiểm thử timeout kết nối cổng VNPay"},
            headers=self.owner_headers,
        )
        self.assertEqual(add_sub_status, 201)
        self.assertEqual(task_after_add["subtaskTotalCount"], 4)
        added_sub = task_after_add["subtasks"][-1]
        self.assertFalse(added_sub["done"])

        toggle_status, task_after_toggle = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/tasks/task-ec-102/subtasks/{added_sub['id']}",
            body={"done": True},
            headers=self.owner_headers,
        )
        self.assertEqual(toggle_status, 200)
        self.assertEqual(task_after_toggle["subtaskCompletedCount"], 3)

        del_sub_status, task_after_del = self.app.dispatch(
            "DELETE",
            f"/api/v1/projects/teamhub/tasks/task-ec-102/subtasks/{added_sub['id']}",
            headers=self.owner_headers,
        )
        self.assertEqual(del_sub_status, 200)
        self.assertEqual(task_after_del["subtaskTotalCount"], 3)

        # 3. Tải lên, tải xuống (raw bytes) và xóa tệp đính kèm, đồng thời làm sạch tên tệp path traversal
        raw_payload = b"TeamHub Phase 1 attachment content"
        up_status, task_after_upload = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/tasks/task-ec-102/attachments",
            body={
                "filename": "../../spec_v1.txt",
                "contentType": "text/plain",
                "contentBase64": base64.b64encode(raw_payload).decode("ascii"),
            },
            headers=self.owner_headers,
        )
        self.assertEqual(up_status, 201)
        self.assertEqual(task_after_upload["attachmentCount"], 1)
        att = task_after_upload["attachments"][0]
        self.assertEqual(att["filename"], "spec_v1.txt")

        dl_status, dl_bytes = self.app.dispatch(
            "GET",
            f"/api/v1/projects/teamhub/tasks/task-ec-102/attachments/{att['id']}",
            headers=self.owner_headers,
        )
        self.assertEqual(dl_status, 200)
        self.assertEqual(dl_bytes, raw_payload)

        del_att_status, task_after_del_att = self.app.dispatch(
            "DELETE",
            f"/api/v1/projects/teamhub/tasks/task-ec-102/attachments/{att['id']}",
            headers=self.owner_headers,
        )
        self.assertEqual(del_att_status, 200)
        self.assertEqual(task_after_del_att["attachmentCount"], 0)

        # 4. Kiểm tra lịch sử hoạt động (Activity Log) đã ghi đầy đủ các thao tác mới nhất trước
        act_status, activities = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/tasks/task-ec-102/activities",
            headers=self.owner_headers,
        )
        self.assertEqual(act_status, 200)
        actions = [entry["action"] for entry in activities]
        self.assertIn("subtask_added", actions)
        self.assertIn("subtask_toggled", actions)
        self.assertIn("attachment_added", actions)
        self.assertIn("attachment_deleted", actions)
        self.assertEqual(actions[0], "attachment_deleted")
