"""
Tác dụng của file: Kiểm thử đơn vị và tích hợp cho phân hệ 3 (Kanban & Task List) và phân hệ 6 (Analytics & Progress Statistics).
Kiểm tra: tạo công việc, lọc từ khóa, kéo thả công việc giữa các cột Kanban, bình luận công việc
và tổng hợp báo cáo thống kê tiến độ dự án (số task theo trạng thái, quá hạn, đóng góp thành viên).
"""

from __future__ import annotations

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
