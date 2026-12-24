"""
Tác dụng của file: Khởi tạo dữ liệu mẫu ban đầu (Seed Data) cho hệ thống Backend TeamHub.
Bao gồm thành viên nhóm đồ án, Workspace KTPM HK2, 6 dự án tiêu biểu, 4 cột Kanban, danh sách công việc,
kênh chat, tin nhắn mẫu và lịch họp tuần để phục vụ kiểm thử và chạy demo ngay lập tức.
"""

from __future__ import annotations

from app.core.security import Role, hash_password
from app.db.base import (
    ChannelEntity,
    KanbanColumnEntity,
    MeetingAttendeeEntity,
    MeetingEntity,
    MessageEntity,
    NotificationEntity,
    ProjectEntity,
    ProjectMemberEntity,
    TaskCommentEntity,
    TaskEntity,
    UserEntity,
    WorkspaceEntity,
)
from app.db.session import DatabaseStore


DEFAULT_KANBAN_COLUMNS = [
    ("todo", "Cần làm (To Do)", "amber"),
    ("in_progress", "Đang thực hiện (In Progress)", "sky"),
    ("review", "Review & QA", "purple"),
    ("done", "Hoàn thành (Done)", "emerald"),
]


# Nạp toàn bộ dữ liệu mẫu (Users, Workspace, Projects, Kanban Columns, Tasks, Channels, Messages, Meetings)
def seed_initial_data(store: DatabaseStore) -> None:
    default_pw_hash = hash_password("TeamHub@2026", salt="teamhubfixedsalt")

    seed_users = [
        UserEntity(
            id="user-hoang-long",
            email="long.hoang@sis.hust.edu.vn",
            full_name="Hoàng Long",
            initials="HL",
            password_hash=default_pw_hash,
            system_role="admin",
            avatar_index=1,
            preferred_language="vi",
            is_online=True,
        ),
        UserEntity(
            id="user-minh-triet",
            email="triet.le@sis.hust.edu.vn",
            full_name="Lê Minh Triết (Lead)",
            initials="MT",
            password_hash=default_pw_hash,
            system_role="owner",
            avatar_index=2,
            preferred_language="vi",
            is_online=True,
        ),
        UserEntity(
            id="user-anh-tuan",
            email="tuan.pa2417065@sis.hust.edu.vn",
            full_name="Phạm Anh Tuấn",
            initials="AT",
            password_hash=default_pw_hash,
            system_role="member",
            avatar_index=3,
            preferred_language="vi",
            is_online=True,
        ),
        UserEntity(
            id="user-thanh-tung",
            email="tung.lt2417069@sis.hust.edu.vn",
            full_name="Lã Thanh Tùng",
            initials="TT",
            password_hash=default_pw_hash,
            system_role="member",
            avatar_index=4,
            preferred_language="vi",
            is_online=False,
        ),
        UserEntity(
            id="user-tuan-phi",
            email="phi.dt2417001@sis.hust.edu.vn",
            full_name="Dương Tuấn Phi",
            initials="TP",
            password_hash=default_pw_hash,
            system_role="member",
            avatar_index=5,
            preferred_language="vi",
            is_online=True,
        ),
    ]
    for user in seed_users:
        store.save_user(user)

    workspace = WorkspaceEntity(
        id="ktpm",
        name="KTPM · Đại học HK2",
        cohort_tag="HK2 - 2024",
        owner_id="user-hoang-long",
    )
    store.workspaces[workspace.id] = workspace

    seed_projects = [
        ProjectEntity(
            id="teamhub",
            workspace_id="ktpm",
            name="E-commerce Flutter",
            code="EC",
            description="Xây dựng ứng dụng mua sắm trực tuyến đa nền tảng Flutter, microservices NestJS và cổng thanh toán VNPay.",
            status="active",
            status_label="Đang hoạt động",
            tag="HK2 - 2024",
            default_channel="#dev-team",
            deadline="Sprint 4 • 28 Th05",
            accent="amber",
            invite_code="INV-TEAMHUB-EC",
            avatars=[1, 2],
            favorite=True,
            created_by="user-hoang-long",
        ),
        ProjectEntity(
            id="smartlib",
            workspace_id="ktpm",
            name="SmartLib Thư Viện",
            code="SL",
            description="Hệ thống quét mã RFID tự động mượn trả sách, phân loại sách theo DDC và phân tích số liệu tài liệu đại học.",
            status="active",
            status_label="Đang hoạt động",
            tag="Đồ án chuyên ngành",
            default_channel="#rfid-hardware",
            deadline="Demo GVHD • 15 Th06",
            accent="sky",
            invite_code="INV-SMARTLIB-SL",
            avatars=[3, 4],
            favorite=True,
            created_by="user-minh-triet",
        ),
        ProjectEntity(
            id="portfolio",
            workspace_id="ktpm",
            name="Portfolio & Tech Blog",
            code="PF",
            description="Nền tảng blog công nghệ cộng tác dành cho sinh viên chia sẻ kinh nghiệm đồ án, tích hợp Next.js 14 và Markdown.",
            status="active",
            status_label="Review & QA",
            tag="Dự án phụ",
            default_channel="#ui-feedback",
            deadline="Bàn giao • 02 Th05",
            accent="purple",
            invite_code="INV-PORTFOLIO-PF",
            avatars=[5, 6],
            created_by="user-hoang-long",
        ),
        ProjectEntity(
            id="microservices",
            workspace_id="ktpm",
            name="Microservices Go & gRPC",
            code="GO",
            description="Kiểm thử tải hiệu năng cao, benchmark Protobuf so với JSON RESTful trong mô hình phân tán Kubernetes.",
            status="active",
            status_label="Đang hoạt động",
            tag="R&D Lab",
            default_channel="#grpc-protocol",
            deadline="Báo cáo lab • 30 Th07",
            accent="emerald",
            invite_code="INV-MICRO-GO",
            avatars=[7, 8],
            created_by="user-anh-tuan",
        ),
        ProjectEntity(
            id="realtime",
            workspace_id="ktpm",
            name="Chat Realtime WebRTC",
            code="RT",
            description="Hệ thống gọi video P2P bảo mật mã hóa end-to-end, chia sẻ màn hình chất lượng cao và bảng vẽ đồng bộ nhóm.",
            status="done",
            status_label="Đã hoàn thành",
            tag="Mini Project",
            default_channel="#archive-logs",
            deadline="Đã nghiệm thu • 100%",
            accent="emerald",
            invite_code="INV-WEBRTC-RT",
            avatars=[9, 10],
            created_by="user-hoang-long",
        ),
        ProjectEntity(
            id="archive",
            workspace_id="ktpm",
            name="Website Khoa KTPM",
            code="KT",
            description="Dự án tạm dừng và lưu trữ để bảo tồn dữ liệu báo cáo.",
            status="paused",
            status_label="Tạm dừng",
            tag="HK1 - 2024",
            default_channel="#archive",
            deadline="Đã lưu trữ",
            accent="sky",
            invite_code="INV-ARCHIVE-KT",
            avatars=[],
            archived=True,
            created_by="user-hoang-long",
        ),
    ]

    for project in seed_projects:
        store.projects[project.id] = project
        store.kanban_columns[project.id] = [
            KanbanColumnEntity(
                id=f"col-{project.id}-{idx}",
                project_id=project.id,
                position=idx,
                key=col_key,
                title=col_title,
                accent_color=col_accent,
                wip_limit=3 if col_key == "in_progress" else None,
            )
            for idx, (col_key, col_title, col_accent) in enumerate(DEFAULT_KANBAN_COLUMNS)
        ]

        # Gán quyền thành viên cho dự án
        store.project_members[(project.id, "user-hoang-long")] = ProjectMemberEntity(
            project_id=project.id,
            user_id="user-hoang-long",
            role=Role.OWNER.value,
        )
        store.project_members[(project.id, "user-minh-triet")] = ProjectMemberEntity(
            project_id=project.id,
            user_id="user-minh-triet",
            role=Role.ADMIN.value,
        )
        for member_uid in ["user-anh-tuan", "user-thanh-tung", "user-tuan-phi"]:
            store.project_members[(project.id, member_uid)] = ProjectMemberEntity(
                project_id=project.id,
                user_id=member_uid,
                role=Role.MEMBER.value,
            )

    # Khởi tạo công việc mẫu cho dự án chính `teamhub`
    seed_tasks = [
        TaskEntity(
            id="task-ec-101",
            project_id="teamhub",
            column_index=0,
            position=0,
            title="Thiết kế luồng xác thực OAuth2 & Google Sign-In",
            description="Xây dựng API đăng nhập qua Google và đồng bộ JWT token với ứng dụng di động.",
            priority="high",
            assignee_id="user-minh-triet",
            assignee_name="Lê Minh Triết (Lead)",
            deadline="2024-05-22",
            labels=["Auth", "Backend"],
            subtasks=[
                {"id": "sub-101-1", "title": "Cấu hình Google OAuth Client ID & Redirect URI", "done": True},
                {"id": "sub-101-2", "title": "Xác thực ID Token và cấp phát JWT Access/Refresh", "done": False},
                {"id": "sub-101-3", "title": "Viết unit test cho luồng đăng nhập Google", "done": False},
            ],
            activities=[
                {
                    "id": "act-101-1",
                    "actor_id": "user-hoang-long",
                    "actor_name": "Hoàng Long",
                    "action": "created",
                    "detail": "Đã tạo công việc trong cột 'Cần làm (To Do)'",
                    "created_at": "2026-05-18T09:00:00Z",
                },
            ],
            is_completed=False,
            created_by="user-hoang-long",
        ),
        TaskEntity(
            id="task-ec-102",
            project_id="teamhub",
            column_index=1,
            position=0,
            title="Tích hợp webhook thanh toán VNPay Sandbox",
            description="Xử lý IPN callback, kiểm tra chữ ký HMAC-SHA512 và cập nhật trạng thái đơn hàng.",
            priority="high",
            assignee_id="user-hoang-long",
            assignee_name="Hoàng Long",
            deadline="2024-05-24",
            labels=["Payment", "API"],
            subtasks=[
                {"id": "sub-102-1", "title": "Tạo endpoint nhận IPN callback và kiểm tra HMAC-SHA512", "done": True},
                {"id": "sub-102-2", "title": "Đối soát mã phản hồi giao dịch và cập nhật trạng thái đơn hàng", "done": True},
                {"id": "sub-102-3", "title": "Bổ sung cơ chế chống trùng lặp giao dịch (idempotency)", "done": False},
            ],
            activities=[
                {
                    "id": "act-102-1",
                    "actor_id": "user-hoang-long",
                    "actor_name": "Hoàng Long",
                    "action": "created",
                    "detail": "Đã tạo công việc trong cột 'Cần làm (To Do)'",
                    "created_at": "2026-05-18T09:10:00Z",
                },
                {
                    "id": "act-102-2",
                    "actor_id": "user-hoang-long",
                    "actor_name": "Hoàng Long",
                    "action": "moved",
                    "detail": "Chuyển từ 'Cần làm (To Do)' sang 'Đang thực hiện (In Progress)'",
                    "created_at": "2026-05-19T08:30:00Z",
                },
            ],
            is_completed=False,
            created_by="user-hoang-long",
        ),
        TaskEntity(
            id="task-ec-103",
            project_id="teamhub",
            column_index=2,
            position=0,
            title="Tối ưu hiệu năng kéo thả bảng công việc Kanban",
            description="Đảm bảo thao tác kéo thả giữa 4 cột không gây sụt giảm khung hình.",
            priority="medium",
            assignee_id="user-thanh-tung",
            assignee_name="Lã Thanh Tùng",
            deadline="2024-05-25",
            labels=["UI/UX", "Performance"],
            subtasks=[
                {"id": "sub-103-1", "title": "Cấu hình DragOverlay và PointerSensor distance=6px", "done": True},
                {"id": "sub-103-2", "title": "Áp dụng Optimistic UI với TanStack Query setQueryData", "done": True},
            ],
            activities=[
                {
                    "id": "act-103-1",
                    "actor_id": "user-minh-triet",
                    "actor_name": "Lê Minh Triết (Lead)",
                    "action": "created",
                    "detail": "Đã tạo công việc trong cột 'Review & QA'",
                    "created_at": "2026-05-18T11:00:00Z",
                },
            ],
            is_completed=False,
            created_by="user-minh-triet",
        ),
        TaskEntity(
            id="task-ec-104",
            project_id="teamhub",
            column_index=3,
            position=0,
            title="Thiết lập lược đồ cơ sở dữ liệu PostgreSQL & Redis Pub/Sub",
            description="Hoàn thiện migration cho các bảng người dùng, dự án, công việc và cuộc họp.",
            priority="low",
            assignee_id="user-anh-tuan",
            assignee_name="Phạm Anh Tuấn",
            deadline="2024-05-20",
            labels=["Database", "Infra"],
            is_completed=True,
            created_by="user-hoang-long",
        ),
    ]
    for task in seed_tasks:
        store.tasks[task.id] = task

    store.task_comments["task-ec-102"] = [
        TaskCommentEntity(
            id="comment-1",
            task_id="task-ec-102",
            author_id="user-minh-triet",
            author_name="Lê Minh Triết (Lead)",
            content="Nhớ kiểm tra kỹ mã phản hồi RspCode=00 trước khi xác nhận giao dịch thành công.",
        )
    ]

    # Khởi tạo kênh chat mẫu cho dự án `teamhub`
    seed_channels = [
        ChannelEntity(
            id="chan-dev-team",
            project_id="teamhub",
            name="dev-team",
            description="Trao đổi kỹ thuật backend, kiến trúc API và tích hợp hệ thống.",
            is_direct=False,
        ),
        ChannelEntity(
            id="chan-general",
            project_id="teamhub",
            name="general",
            description="Thông báo chung của nhóm dự án E-commerce Flutter.",
            is_direct=False,
        ),
        ChannelEntity(
            id="chan-ui-ux",
            project_id="teamhub",
            name="ui-ux-design",
            description="Thảo luận giao diện Stitch, design tokens và trải nghiệm người dùng.",
            is_direct=False,
        ),
    ]
    for channel in seed_channels:
        store.channels[channel.id] = channel

    seed_messages = [
        MessageEntity(
            id="msg-101",
            project_id="teamhub",
            channel_id="chan-dev-team",
            sender_id="user-minh-triet",
            sender_name="Lê Minh Triết (Lead)",
            content="Anh em cập nhật tiến độ Sprint 4 trước buổi họp chiều nay nhé!",
            read_by=["user-minh-triet", "user-hoang-long"],
            created_at="2026-05-20T08:30:00Z",
            updated_at="2026-05-20T08:30:00Z",
        ),
        MessageEntity(
            id="msg-102",
            project_id="teamhub",
            channel_id="chan-dev-team",
            sender_id="user-hoang-long",
            sender_name="Hoàng Long",
            content="Mình đã hoàn tất module Pub/Sub cho phần thông báo lịch họp và đồng bộ Kanban.",
            reply_to_id="msg-101",
            read_by=["user-hoang-long"],
            created_at="2026-05-20T08:35:00Z",
            updated_at="2026-05-20T08:35:00Z",
        ),
    ]
    for msg in seed_messages:
        store.messages[msg.id] = msg

    # Khởi tạo lịch họp mẫu cho tuần 20-26/05/2024
    seed_meetings = [
        MeetingEntity(
            id="meet-201",
            project_id="teamhub",
            title="Họp Daily & Đồng bộ Sprint 4",
            date="2024-05-20",
            start_time="09:00",
            end_time="10:00",
            category="Họp Daily / Sprint",
            meet_enabled=True,
            meet_link="https://meet.google.com/thb-spr4-dly",
            description="Rà soát tiến độ tích hợp VNPay và bàn giao giao diện Kanban.",
            organizer_id="user-hoang-long",
        ),
        MeetingEntity(
            id="meet-202",
            project_id="teamhub",
            title="Review kiến trúc Backend với GVHD",
            date="2024-05-23",
            start_time="14:00",
            end_time="15:30",
            category="Báo cáo GVHD",
            meet_enabled=True,
            meet_link="https://meet.google.com/thb-gvhd-rev",
            description="Trình bày mô hình Publish/Subscribe và phân tách module FastAPI.",
            organizer_id="user-minh-triet",
        ),
    ]
    for meeting in seed_meetings:
        store.meetings[meeting.id] = meeting
        for user in seed_users:
            store.meeting_attendees[(meeting.id, user.id)] = MeetingAttendeeEntity(
                meeting_id=meeting.id,
                user_id=user.id,
                rsvp_status="accepted" if user.id == meeting.organizer_id else "pending",
            )

    # Bổ sung kênh chat, công việc và lịch họp khởi tạo cho các dự án còn lại để chuyển dự án có dữ liệu thật
    extra_channels = [
        ChannelEntity(
            id="chan-smartlib-rfid",
            project_id="smartlib",
            name="rfid-hardware",
            description="Trao đổi tích hợp đầu đọc RFID và API quản lý sách.",
        ),
        ChannelEntity(
            id="chan-smartlib-general",
            project_id="smartlib",
            name="general",
            description="Kênh chung dự án SmartLib Thư Viện.",
        ),
        ChannelEntity(
            id="chan-portfolio-ui",
            project_id="portfolio",
            name="ui-feedback",
            description="Góp ý giao diện Markdown Blog & Next.js.",
        ),
        ChannelEntity(
            id="chan-micro-grpc",
            project_id="microservices",
            name="grpc-protocol",
            description="Thảo luận Protobuf schema & benchmark gRPC.",
        ),
        ChannelEntity(
            id="chan-realtime-logs",
            project_id="realtime",
            name="archive-logs",
            description="Lưu trữ biên bản nghiệm thu WebRTC.",
        ),
        ChannelEntity(
            id="chan-archive-main",
            project_id="archive",
            name="archive",
            description="Kênh lưu trữ Website Khoa KTPM.",
        ),
    ]
    for ch in extra_channels:
        store.channels[ch.id] = ch

    extra_tasks = [
        TaskEntity(
            id="task-sl-201",
            project_id="smartlib",
            column_index=1,
            position=0,
            title="Kết nối đầu đọc thẻ RFID UHF qua cổng serial",
            description="Đọc mã EPC từ thẻ sách và đồng bộ bảng tồn kho thư viện.",
            priority="high",
            assignee_id="user-anh-tuan",
            assignee_name="Phạm Anh Tuấn",
            deadline="2024-05-24",
            labels=["Hardware", "RFID"],
            is_completed=False,
            created_by="user-minh-triet",
        ),
        TaskEntity(
            id="task-sl-202",
            project_id="smartlib",
            column_index=3,
            position=0,
            title="Hoàn thiện bộ phân loại sách theo mã DDC",
            description="Nhập danh mục 10 nhóm chính DDC và tìm kiếm full-text.",
            priority="medium",
            assignee_id="user-tuan-phi",
            assignee_name="Dương Tuấn Phi",
            deadline="2024-05-19",
            labels=["Backend"],
            is_completed=True,
            created_by="user-minh-triet",
        ),
        TaskEntity(
            id="task-pf-301",
            project_id="portfolio",
            column_index=2,
            position=0,
            title="Kiểm thử hiển thị Markdown & syntax highlight",
            description="Đảm bảo code block và bảng biểu hiển thị chuẩn trên mobile.",
            priority="medium",
            assignee_id="user-thanh-tung",
            assignee_name="Lã Thanh Tùng",
            deadline="2024-05-26",
            labels=["Frontend", "QA"],
            is_completed=False,
            created_by="user-hoang-long",
        ),
        TaskEntity(
            id="task-rt-501",
            project_id="realtime",
            column_index=3,
            position=0,
            title="Hoàn tất bàn giao và nghiệm thu P2P WebRTC",
            description="Đã bảo vệ và lưu trữ báo cáo cuối kỳ.",
            priority="low",
            assignee_id="user-hoang-long",
            assignee_name="Hoàng Long",
            deadline="2024-05-15",
            labels=["WebRTC", "Done"],
            is_completed=True,
            created_by="user-hoang-long",
        ),
    ]
    for task in extra_tasks:
        store.tasks[task.id] = task

    smartlib_meeting = MeetingEntity(
        id="meet-301",
        project_id="smartlib",
        title="Demo đọc thẻ RFID với GVHD",
        date="2024-05-22",
        start_time="10:00",
        end_time="11:30",
        category="Báo cáo GVHD",
        meet_enabled=True,
        meet_link="https://meet.google.com/thb-slb-dem",
        description="Kiểm thử mượn trả sách tự động trên bộ kit RFID.",
        organizer_id="user-minh-triet",
    )
    store.meetings[smartlib_meeting.id] = smartlib_meeting
    for user in seed_users:
        store.meeting_attendees[(smartlib_meeting.id, user.id)] = MeetingAttendeeEntity(
            meeting_id=smartlib_meeting.id,
            user_id=user.id,
            rsvp_status="accepted" if user.id == smartlib_meeting.organizer_id else "pending",
        )

    store.notifications["notif-seed-1"] = NotificationEntity(
        id="notif-seed-1",
        user_id="user-hoang-long",
        project_id="teamhub",
        event_type="meeting.created",
        title="Lời mời họp mới: Họp Daily & Đồng bộ Sprint 4",
        body="Dự án E-commerce Flutter (2024-05-20 09:00-10:00). Danh mục: Họp Daily / Sprint.",
        channel_delivery="in_app+email",
        is_read=False,
        metadata={"meetingId": "meet-201", "date": "2024-05-20"},
        created_at="2026-05-20T07:30:00Z",
    )
