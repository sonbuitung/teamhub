"""
Tác dụng của file: Kiểm thử đơn vị và tích hợp cho phân hệ 4 (Chat & Realtime) và phân hệ 5 (Calendar, Meetings & Pub/Sub).
Kiểm tra: gửi/sửa/xóa/trả lời tin nhắn, đếm tin chưa đọc, trạng thái đang gõ (typing), đặt lịch họp,
phát thông báo Publish/Subscribe (in-app + email kèm tệp lịch .ics), chống trùng lặp nhắc lịch và Lịch biểu chung.
"""

from __future__ import annotations

from app.pubsub.notification_worker import get_notification_worker
from tests.conftest import BackendTestCase


class TestChatMeetingsAndPubSub(BackendTestCase):
    """Kiểm thử luồng Chat, Đặt lịch họp, Lịch biểu chung và cơ chế Publish/Subscribe."""

    def test_chat_channels_messaging_reply_edit_and_unread_count(self) -> None:
        # Gửi tin nhắn mới trả lời tin nhắn msg-102 trong kênh #dev-team
        send_status, sent_msg = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/chat/channels/dev-team/messages",
            body={
                "content": "Tuyệt vời, mình đang viết tiếp bộ unit test cho các API endpoint.",
                "replyToId": "msg-102",
            },
            headers=self.owner_headers,
        )
        self.assertEqual(send_status, 201)
        msg_id = sent_msg["id"]
        self.assertEqual(sent_msg["replyToId"], "msg-102")

        # Chỉnh sửa tin nhắn vừa gửi
        edit_status, edited_msg = self.app.dispatch(
            "PATCH",
            f"/api/v1/projects/teamhub/chat/messages/{msg_id}",
            body={"content": "Tuyệt vời, mình đã hoàn thiện xong toàn bộ unit test cho Backend."},
            headers=self.owner_headers,
        )
        self.assertEqual(edit_status, 200)
        self.assertTrue(edited_msg["isEdited"])

        # Cập nhật trạng thái đang soạn tin (Typing Indicator)
        typing_status, typing_state = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/chat/channels/dev-team/typing",
            body={"isTyping": True},
            headers=self.owner_headers,
        )
        self.assertEqual(typing_status, 200)
        self.assertIn("user-hoang-long", typing_state["typingUserIds"])

        # Đánh dấu toàn bộ tin nhắn trong kênh đã đọc
        read_status, read_result = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/chat/channels/dev-team/read",
            headers=self.owner_headers,
        )
        self.assertEqual(read_status, 200)
        self.assertGreaterEqual(read_result["markedReadCount"], 0)

    def test_meeting_pubsub_notifications_ics_and_deduplication(self) -> None:
        worker = get_notification_worker(self.broker)
        initial_emails = len(worker.email_outbox)

        # Kiểm tra ràng buộc giờ kết thúc phải sau giờ bắt đầu
        invalid_status, _ = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/meetings",
            body={
                "title": "Họp lỗi giờ",
                "date": "2024-05-25",
                "time": "15:00",
                "endTime": "14:00",
            },
            headers=self.owner_headers,
        )
        self.assertEqual(invalid_status, 422)

        # Đặt lịch cuộc họp mới hợp lệ -> kích hoạt Pub/Sub phát thông báo In-App và Email kèm tệp lịch .ics
        create_status, meeting = self.app.dispatch(
            "POST",
            "/api/v1/projects/teamhub/meetings",
            body={
                "title": "Họp Sprint Review HK2",
                "date": "2024-05-25",
                "time": "09:30",
                "endTime": "11:00",
                "category": "Họp Daily / Sprint",
                "meet": True,
                "description": "Demo toàn bộ phân hệ Backend và cơ chế Publish/Subscribe.",
            },
            headers=self.owner_headers,
        )
        self.assertEqual(create_status, 201)
        meeting_id = meeting["id"]
        self.assertTrue(meeting["meetLink"].startswith("https://meet.google.com/"))

        # Xác nhận tiến trình nền đã tự động gửi email mời họp đính kèm tệp lịch .ics cho cả 5 thành viên
        self.assertEqual(len(worker.email_outbox) - initial_emails, 5)
        latest_email = worker.email_outbox[-1]
        self.assertIsNotNone(latest_email.ics_attachment)
        self.assertIn("BEGIN:VCALENDAR", latest_email.ics_attachment or "")

        # Xác nhận thông báo In-App đã có trong hộp thư người dùng
        notif_status, my_notifs = self.app.dispatch(
            "GET",
            "/api/v1/users/me/notifications",
            headers=self.owner_headers,
        )
        self.assertEqual(notif_status, 200)
        self.assertTrue(any("Họp Sprint Review HK2" in n["title"] for n in my_notifs))

        # Xuất tệp lịch .ics qua API endpoint (hỗ trợ cả query token cho link tải trực tiếp)
        ics_status, ics_text = self.app.dispatch(
            "GET",
            f"/api/v1/projects/teamhub/meetings/{meeting_id}/ics",
            query={"token": self.owner_token},
        )
        self.assertEqual(ics_status, 200)
        self.assertIn("SUMMARY:[E-commerce Flutter] Họp Sprint Review HK2", ics_text)

        # Kích hoạt nhắc lịch họp lần 1 -> thành công; gọi lần 2 -> bị chặn trùng lặp (deduplicated = True)
        _, rem1 = self.app.dispatch(
            "POST",
            f"/api/v1/projects/teamhub/meetings/{meeting_id}/remind",
            headers=self.owner_headers,
        )
        self.assertTrue(rem1["reminderDispatched"])
        self.assertFalse(rem1["deduplicated"])

        _, rem2 = self.app.dispatch(
            "POST",
            f"/api/v1/projects/teamhub/meetings/{meeting_id}/remind",
            headers=self.owner_headers,
        )
        self.assertFalse(rem2["reminderDispatched"])
        self.assertTrue(rem2["deduplicated"])

    def test_unified_calendar_and_drag_drop_task_deadline(self) -> None:
        # Xem lịch biểu chung kết hợp cả cuộc họp và công việc
        cal_status, cal_data = self.app.dispatch(
            "GET",
            "/api/v1/projects/teamhub/calendar",
            query={"view": "week"},
            headers=self.owner_headers,
        )
        self.assertEqual(cal_status, 200)
        self.assertGreaterEqual(cal_data["meetingCount"], 2)
        self.assertGreaterEqual(cal_data["taskDeadlineCount"], 4)

        # Kéo thả công việc trên lịch để dời hạn hoàn thành
        resched_status, resched = self.app.dispatch(
            "PATCH",
            "/api/v1/projects/teamhub/calendar/tasks/task-ec-102/deadline",
            body={"deadline": "2024-05-26"},
            headers=self.owner_headers,
        )
        self.assertEqual(resched_status, 200)
        self.assertEqual(resched["oldDeadline"], "2024-05-24")
        self.assertEqual(resched["deadline"], "2024-05-26")
