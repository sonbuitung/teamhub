// Lightweight offline/test fallback store used ONLY when the FastAPI backend is unreachable.
import { projects as initialSeedProjects } from "@/mocks/workspace";
import type { ProjectSummary } from "@/app/types";
import type {
  AuthUser,
  ChatChannel,
  ChatMessage,
  KanbanColumn,
  MeetingItem,
  NotificationItem,
  ProjectMember,
  ProjectOverviewReport,
  TaskComment,
  TaskItem,
} from "./api-types";

export const DEFAULT_DEMO_AUTH_USER: AuthUser = {
  id: "user-hoang-long",
  email: "long.hoang@sis.hust.edu.vn",
  full_name: "Hoàng Long",
  initials: "HL",
  system_role: "admin",
  avatar_index: 1,
  preferred_language: "vi",
  is_online: true,
  created_at: "2026-02-01T08:00:00Z",
};

interface FallbackState {
  users: AuthUser[];
  currentUser: AuthUser;
  projects: ProjectSummary[];
  members: Record<string, ProjectMember[]>;
  columns: Record<string, KanbanColumn[]>;
  tasks: TaskItem[];
  comments: Record<string, TaskComment[]>;
  channels: ChatChannel[];
  messages: ChatMessage[];
  meetings: MeetingItem[];
  notifications: NotificationItem[];
}

function buildInitialState(): FallbackState {
  const users: AuthUser[] = [
    { ...DEFAULT_DEMO_AUTH_USER },
    {
      id: "user-minh-triet",
      email: "triet.le@sis.hust.edu.vn",
      full_name: "Lê Minh Triết (Lead)",
      initials: "MT",
      system_role: "owner",
      avatar_index: 2,
      preferred_language: "vi",
      is_online: true,
      created_at: "2026-02-01T08:00:00Z",
    },
    {
      id: "user-anh-tuan",
      email: "tuan.pa2417065@sis.hust.edu.vn",
      full_name: "Phạm Anh Tuấn",
      initials: "AT",
      system_role: "member",
      avatar_index: 3,
      preferred_language: "vi",
      is_online: true,
      created_at: "2026-02-01T08:00:00Z",
    },
    {
      id: "user-thanh-tung",
      email: "tung.lt2417069@sis.hust.edu.vn",
      full_name: "Lã Thanh Tùng",
      initials: "TT",
      system_role: "member",
      avatar_index: 4,
      preferred_language: "vi",
      is_online: false,
      created_at: "2026-02-01T08:00:00Z",
    },
    {
      id: "user-tuan-phi",
      email: "phi.dt2417001@sis.hust.edu.vn",
      full_name: "Dương Tuấn Phi",
      initials: "TP",
      system_role: "member",
      avatar_index: 5,
      preferred_language: "vi",
      is_online: true,
      created_at: "2026-02-01T08:00:00Z",
    },
  ];

  const seedInviteCodes: Record<string, string> = {
    teamhub: "INV-TEAMHUB-EC",
    smartlib: "INV-SMARTLIB-SL",
    portfolio: "INV-PORTFOLIO-PF",
    microservices: "INV-MICRO-GO",
    realtime: "INV-WEBRTC-RT",
    archive: "INV-ARCHIVE-KT",
  };

  const projects: ProjectSummary[] = initialSeedProjects.map((item) => ({
    ...item,
    inviteCode: seedInviteCodes[item.id] ?? `INV-${item.id.toUpperCase()}-${item.code}`,
  }));

  const members: Record<string, ProjectMember[]> = {};
  const columns: Record<string, KanbanColumn[]> = {};
  for (const project of projects) {
    members[project.id] = users.map((u, idx) => ({
      userId: u.id,
      email: u.email,
      fullName: u.full_name,
      initials: u.initials,
      role: idx === 0 ? "owner" : idx === 1 ? "admin" : "member",
      isOnline: u.is_online,
      joinedAt: "2026-02-01T08:00:00Z",
    }));
    columns[project.id] = [
      { id: `col-${project.id}-0`, project_id: project.id, position: 0, key: "todo", title: "Cần làm (To Do)", accent_color: "amber", wip_limit: null },
      { id: `col-${project.id}-1`, project_id: project.id, position: 1, key: "in_progress", title: "Đang thực hiện (In Progress)", accent_color: "sky", wip_limit: 3 },
      { id: `col-${project.id}-2`, project_id: project.id, position: 2, key: "review", title: "Review & QA", accent_color: "purple", wip_limit: null },
      { id: `col-${project.id}-3`, project_id: project.id, position: 3, key: "done", title: "Hoàn thành (Done)", accent_color: "emerald", wip_limit: null },
    ];
  }

  const tasks: TaskItem[] = [
    {
      id: "task-ec-101",
      projectId: "teamhub",
      column: 0,
      position: 0,
      title: "Thiết kế luồng xác thực OAuth2 & Google Sign-In",
      description: "Xây dựng API đăng nhập qua Google và đồng bộ JWT token.",
      priority: "high",
      assigneeId: "user-minh-triet",
      assignee: "Lê Minh Triết (Lead)",
      deadline: "2024-05-22",
      labels: ["Auth", "Backend"],
      subtasks: [
        { id: "sub-101-1", title: "Cấu hình Google OAuth Client ID & Redirect URI", done: true },
        { id: "sub-101-2", title: "Xác thực ID Token và cấp phát JWT Access/Refresh", done: false },
        { id: "sub-101-3", title: "Viết unit test cho luồng đăng nhập Google", done: false },
      ],
      subtaskCompletedCount: 1,
      subtaskTotalCount: 3,
      attachments: [],
      attachmentCount: 0,
      activities: [
        {
          id: "act-101-1",
          actor_id: "user-hoang-long",
          actor_name: "Hoàng Long",
          action: "created",
          detail: "Đã tạo công việc trong cột 'Cần làm (To Do)'",
          created_at: "2026-05-18T09:00:00Z",
        },
      ],
      isCompleted: false,
      commentCount: 0,
      createdBy: "user-hoang-long",
      createdAt: "2026-05-18T09:00:00Z",
      updatedAt: "2026-05-18T09:00:00Z",
    },
    {
      id: "task-ec-102",
      projectId: "teamhub",
      column: 1,
      position: 0,
      title: "Tích hợp webhook thanh toán VNPay Sandbox",
      description: "Xử lý IPN callback, kiểm tra chữ ký HMAC-SHA512.",
      priority: "high",
      assigneeId: "user-hoang-long",
      assignee: "Hoàng Long",
      deadline: "2024-05-24",
      labels: ["Payment", "API"],
      subtasks: [
        { id: "sub-102-1", title: "Tạo endpoint nhận IPN callback và kiểm tra HMAC-SHA512", done: true },
        { id: "sub-102-2", title: "Đối soát mã phản hồi giao dịch và cập nhật trạng thái đơn hàng", done: true },
        { id: "sub-102-3", title: "Bổ sung cơ chế chống trùng lặp giao dịch (idempotency)", done: false },
      ],
      subtaskCompletedCount: 2,
      subtaskTotalCount: 3,
      attachments: [],
      attachmentCount: 0,
      activities: [
        {
          id: "act-102-1",
          actor_id: "user-hoang-long",
          actor_name: "Hoàng Long",
          action: "created",
          detail: "Đã tạo công việc trong cột 'Cần làm (To Do)'",
          created_at: "2026-05-18T09:10:00Z",
        },
        {
          id: "act-102-2",
          actor_id: "user-hoang-long",
          actor_name: "Hoàng Long",
          action: "moved",
          detail: "Chuyển từ 'Cần làm (To Do)' sang 'Đang thực hiện (In Progress)'",
          created_at: "2026-05-19T08:30:00Z",
        },
      ],
      isCompleted: false,
      commentCount: 1,
      createdBy: "user-hoang-long",
      createdAt: "2026-05-18T09:00:00Z",
      updatedAt: "2026-05-18T09:00:00Z",
    },
    {
      id: "task-ec-103",
      projectId: "teamhub",
      column: 2,
      position: 0,
      title: "Tối ưu hiệu năng kéo thả bảng công việc Kanban",
      description: "Đảm bảo thao tác kéo thả giữa các cột không bị giật.",
      priority: "medium",
      assigneeId: "user-thanh-tung",
      assignee: "Lã Thanh Tùng",
      deadline: "2024-05-25",
      labels: ["UI/UX", "Performance"],
      subtasks: [
        { id: "sub-103-1", title: "Cấu hình DragOverlay và PointerSensor distance=6px", done: true },
        { id: "sub-103-2", title: "Áp dụng Optimistic UI với TanStack Query setQueryData", done: true },
      ],
      subtaskCompletedCount: 2,
      subtaskTotalCount: 2,
      attachments: [],
      attachmentCount: 0,
      activities: [
        {
          id: "act-103-1",
          actor_id: "user-minh-triet",
          actor_name: "Lê Minh Triết (Lead)",
          action: "created",
          detail: "Đã tạo công việc trong cột 'Review & QA'",
          created_at: "2026-05-18T11:00:00Z",
        },
      ],
      isCompleted: false,
      commentCount: 0,
      createdBy: "user-minh-triet",
      createdAt: "2026-05-18T09:00:00Z",
      updatedAt: "2026-05-18T09:00:00Z",
    },
    {
      id: "task-ec-104",
      projectId: "teamhub",
      column: 3,
      position: 0,
      title: "Thiết lập lược đồ cơ sở dữ liệu PostgreSQL & Redis Pub/Sub",
      description: "Hoàn thiện migration cho các bảng người dùng, dự án và công việc.",
      priority: "low",
      assigneeId: "user-anh-tuan",
      assignee: "Phạm Anh Tuấn",
      deadline: "2024-05-20",
      labels: ["Database", "Infra"],
      subtasks: [],
      subtaskCompletedCount: 0,
      subtaskTotalCount: 0,
      attachments: [],
      attachmentCount: 0,
      activities: [],
      isCompleted: true,
      commentCount: 0,
      createdBy: "user-hoang-long",
      createdAt: "2026-05-18T09:00:00Z",
      updatedAt: "2026-05-18T09:00:00Z",
    },
  ];

  const comments: Record<string, TaskComment[]> = {
    "task-ec-102": [
      {
        id: "comment-1",
        task_id: "task-ec-102",
        author_id: "user-minh-triet",
        author_name: "Lê Minh Triết (Lead)",
        content: "Nhớ kiểm tra kỹ mã phản hồi RspCode=00 trước khi xác nhận giao dịch.",
        created_at: "2026-05-19T10:00:00Z",
      },
    ],
  };

  const channels: ChatChannel[] = [
    {
      id: "chan-dev-team",
      projectId: "teamhub",
      name: "dev-team",
      displayName: "#dev-team",
      description: "Trao đổi kỹ thuật backend, kiến trúc API và tích hợp hệ thống.",
      isDirect: false,
      unreadCount: 0,
      messageCount: 2,
      typingUserIds: [],
    },
    {
      id: "chan-general",
      projectId: "teamhub",
      name: "general",
      displayName: "#general",
      description: "Thông báo chung của nhóm dự án.",
      isDirect: false,
      unreadCount: 0,
      messageCount: 0,
      typingUserIds: [],
    },
    {
      id: "chan-ui-ux",
      projectId: "teamhub",
      name: "ui-ux-design",
      displayName: "#ui-ux-design",
      description: "Thảo luận giao diện Stitch và trải nghiệm người dùng.",
      isDirect: false,
      unreadCount: 0,
      messageCount: 0,
      typingUserIds: [],
    },
    {
      id: "chan-smartlib-rfid",
      projectId: "smartlib",
      name: "rfid-hardware",
      displayName: "#rfid-hardware",
      description: "Trao đổi tích hợp đầu đọc RFID.",
      isDirect: false,
      unreadCount: 0,
      messageCount: 0,
      typingUserIds: [],
    },
    {
      id: "chan-smartlib-general",
      projectId: "smartlib",
      name: "general",
      displayName: "#general",
      description: "Kênh chung dự án SmartLib.",
      isDirect: false,
      unreadCount: 0,
      messageCount: 0,
      typingUserIds: [],
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: "msg-101",
      projectId: "teamhub",
      channelId: "chan-dev-team",
      senderId: "user-minh-triet",
      senderName: "Lê Minh Triết (Lead)",
      content: "Anh em cập nhật tiến độ Sprint 4 trước buổi họp chiều nay nhé!",
      replyToId: null,
      isEdited: false,
      isDeleted: false,
      readBy: ["user-minh-triet", "user-hoang-long"],
      createdAt: "2026-05-20T08:30:00Z",
      updatedAt: "2026-05-20T08:30:00Z",
    },
    {
      id: "msg-102",
      projectId: "teamhub",
      channelId: "chan-dev-team",
      senderId: "user-hoang-long",
      senderName: "Hoàng Long",
      content: "Mình đã hoàn tất module Pub/Sub cho phần thông báo lịch họp và đồng bộ Kanban.",
      replyToId: "msg-101",
      isEdited: false,
      isDeleted: false,
      readBy: ["user-hoang-long"],
      createdAt: "2026-05-20T08:35:00Z",
      updatedAt: "2026-05-20T08:35:00Z",
    },
  ];

  const meetings: MeetingItem[] = [
    {
      id: "meet-201",
      projectId: "teamhub",
      title: "Họp Daily & Đồng bộ Sprint 4",
      date: "2024-05-20",
      time: "09:00",
      startTime: "09:00",
      endTime: "10:00",
      category: "Họp Daily / Sprint",
      meet: true,
      meetLink: "https://meet.google.com/thb-spr4-dly",
      description: "Rà soát tiến độ tích hợp VNPay và bàn giao giao diện Kanban.",
      status: "scheduled",
      organizerId: "user-hoang-long",
      attendees: users.map((u) => ({
        userId: u.id,
        fullName: u.full_name,
        email: u.email,
        rsvpStatus: u.id === "user-hoang-long" ? "accepted" : "pending",
        respondedAt: u.id === "user-hoang-long" ? "2026-05-19T08:00:00Z" : null,
      })),
      createdAt: "2026-05-19T08:00:00Z",
    },
    {
      id: "meet-202",
      projectId: "teamhub",
      title: "Review kiến trúc Backend với GVHD",
      date: "2024-05-23",
      time: "14:00",
      startTime: "14:00",
      endTime: "15:30",
      category: "Báo cáo GVHD",
      meet: true,
      meetLink: "https://meet.google.com/thb-gvhd-rev",
      description: "Trình bày mô hình Publish/Subscribe và phân tách module FastAPI.",
      status: "scheduled",
      organizerId: "user-minh-triet",
      attendees: users.map((u) => ({
        userId: u.id,
        fullName: u.full_name,
        email: u.email,
        rsvpStatus: u.id === "user-minh-triet" ? "accepted" : "pending",
        respondedAt: u.id === "user-minh-triet" ? "2026-05-19T08:00:00Z" : null,
      })),
      createdAt: "2026-05-19T08:00:00Z",
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: "notif-seed-1",
      user_id: "user-hoang-long",
      project_id: "teamhub",
      event_type: "meeting.created",
      title: "Lời mời họp mới: Họp Daily & Đồng bộ Sprint 4",
      body: "Dự án E-commerce Flutter (2024-05-20 09:00-10:00).",
      channel_delivery: "in_app+email",
      is_read: false,
      metadata: { meetingId: "meet-201", date: "2024-05-20" },
      created_at: "2026-05-20T07:30:00Z",
    },
  ];

  return {
    users,
    currentUser: users[0],
    projects,
    members,
    columns,
    tasks,
    comments,
    channels,
    messages,
    meetings,
    notifications,
  };
}

let state: FallbackState = buildInitialState();

export function resetFallbackStore(): void {
  state = buildInitialState();
}

export function getFallbackStore(): FallbackState {
  return state;
}

// Return only projects where the specified user is a member, annotated with their project role.
export function getFallbackUserProjects(userId?: string): ProjectSummary[] {
  const uid = userId ?? state.currentUser.id;
  return state.projects.flatMap((proj) => {
    const membership = (state.members[proj.id] ?? []).find((m) => m.userId === uid);
    if (!membership) return [];
    return [{ ...proj, currentUserRole: membership.role }];
  });
}

export function ensureProjectFallbackColumns(projectId: string): KanbanColumn[] {
  if (!state.columns[projectId]) {
    state.columns[projectId] = [
      { id: `col-${projectId}-0`, project_id: projectId, position: 0, key: "todo", title: "Cần làm (To Do)", accent_color: "amber" },
      { id: `col-${projectId}-1`, project_id: projectId, position: 1, key: "in_progress", title: "Đang thực hiện (In Progress)", accent_color: "sky" },
      { id: `col-${projectId}-2`, project_id: projectId, position: 2, key: "review", title: "Review & QA", accent_color: "purple" },
      { id: `col-${projectId}-3`, project_id: projectId, position: 3, key: "done", title: "Hoàn thành (Done)", accent_color: "emerald" },
    ];
  }
  return state.columns[projectId];
}

export function computeFallbackOverview(
  projectId: string,
  referenceDate = "2024-05-23",
): ProjectOverviewReport {
  const project = state.projects.find((p) => p.id === projectId);
  const cols = ensureProjectFallbackColumns(projectId);
  const doneIdx = cols.find((c) => c.key === "done")?.position ?? 3;
  const projectTasks = state.tasks.filter((t) => t.projectId === projectId);
  const completed = projectTasks.filter((t) => t.isCompleted || t.column === doneIdx).length;
  const overdue = projectTasks.filter(
    (t) => !(t.isCompleted || t.column === doneIdx) && t.deadline < referenceDate,
  );
  const projectMembers = state.members[projectId] ?? [];
  const projectMessages = state.messages.filter(
    (m) => m.projectId === projectId && !m.isDeleted,
  );
  const projectMeetings = state.meetings.filter(
    (m) => m.projectId === projectId && m.status !== "cancelled",
  );

  return {
    project_id: projectId,
    project_name: project?.name ?? projectId,
    reference_date: referenceDate,
    total_tasks: projectTasks.length,
    completed_tasks: completed,
    in_progress_tasks: projectTasks.length - completed,
    overdue_tasks_count: overdue.length,
    completion_rate: projectTasks.length
      ? Math.round((completed / projectTasks.length) * 100)
      : 0,
    status_breakdown: cols.map((c) => ({
      column_index: c.position,
      column_key: c.key,
      column_title: c.title,
      task_count: projectTasks.filter((t) => t.column === c.position).length,
    })),
    overdue_tasks: overdue.map((t) => ({
      id: t.id,
      title: t.title,
      assignee: t.assignee,
      deadline: t.deadline,
      priority: t.priority,
      column: t.column,
    })),
    member_contributions: projectMembers.map((m) => {
      const mTasks = projectTasks.filter(
        (t) =>
          t.assigneeId === m.userId ||
          t.assignee.toLowerCase().includes(m.fullName.toLowerCase()),
      );
      return {
        user_id: m.userId,
        full_name: m.fullName,
        role: m.role,
        assigned_tasks: mTasks.length,
        completed_tasks: mTasks.filter((t) => t.isCompleted || t.column === doneIdx).length,
        overdue_tasks: mTasks.filter(
          (t) => !(t.isCompleted || t.column === doneIdx) && t.deadline < referenceDate,
        ).length,
        messages_sent: projectMessages.filter((msg) => msg.senderId === m.userId).length,
        meetings_accepted: projectMeetings.filter((mt) =>
          mt.attendees.some((a) => a.userId === m.userId && a.rsvpStatus === "accepted"),
        ).length,
      };
    }),
  };
}
