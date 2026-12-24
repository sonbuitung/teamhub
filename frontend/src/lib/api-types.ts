// Strict TypeScript contracts mirroring all 6 FastAPI backend modules.
import type { ProjectSummary, WorkspaceSummary } from "@/app/types";

export type LanguageCode = "vi" | "en";
export type ProjectRole = "owner" | "admin" | "member";
export type TaskPriority = "low" | "medium" | "high";
export type RsvpStatus = "pending" | "accepted" | "declined" | "tentative";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  initials: string;
  system_role: string;
  avatar_index: number;
  preferred_language: LanguageCode;
  is_online: boolean;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  project_id: string;
  event_type: string;
  title: string;
  body: string;
  channel_delivery: string;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ProjectMember {
  userId: string;
  email: string;
  fullName: string;
  initials: string;
  role: ProjectRole;
  isOnline: boolean;
  joinedAt: string;
}

export interface ProjectDetail extends ProjectSummary {
  members: ProjectMember[];
}

export interface ProjectCatalogResponse {
  items: ProjectSummary[];
  total: number;
  metrics: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    pausedOrArchivedProjects: number;
  };
}

export interface KanbanColumn {
  id: string;
  project_id: string;
  position: number;
  key: string;
  title: string;
  accent_color: string;
  wip_limit?: number | null;
  taskCount?: number;
  tasks?: TaskItem[];
}

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskAttachment {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  url: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface TaskActivity {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  detail: string;
  created_at: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  column: number;
  position: number;
  title: string;
  description: string;
  priority: TaskPriority;
  assigneeId: string | null;
  assignee: string;
  deadline: string;
  labels: string[];
  subtasks?: TaskSubtask[];
  subtaskCompletedCount?: number;
  subtaskTotalCount?: number;
  attachments?: TaskAttachment[];
  attachmentCount?: number;
  activities?: TaskActivity[];
  isCompleted: boolean;
  commentCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TaskBoardResponse {
  projectId: string;
  total: number;
  items: TaskItem[];
  columns: (KanbanColumn & { taskCount: number; tasks: TaskItem[] })[];
  projectMetrics: {
    completed_tasks: number;
    total_tasks: number;
    progress: number;
  };
}

export interface TaskComment {
  id: string;
  task_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_at: string;
}

export interface ChatChannel {
  id: string;
  projectId: string;
  name: string;
  displayName: string;
  description: string;
  isDirect: boolean;
  participantIds?: string[];
  unreadCount: number;
  messageCount?: number;
  typingUserIds?: string[];
}

export interface ChatChannelsResponse {
  projectId: string;
  totalUnread: number;
  onlineUserIds: string[];
  channels: ChatChannel[];
}

export interface ChatMessage {
  id: string;
  projectId: string;
  channelId: string;
  senderId: string;
  senderName: string;
  content: string;
  replyToId: string | null;
  isEdited: boolean;
  isDeleted: boolean;
  readBy: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessagesResponse {
  projectId: string;
  channelId: string;
  channelName: string;
  typingUserIds: string[];
  items: ChatMessage[];
}

export interface MeetingAttendee {
  userId: string;
  fullName: string;
  email: string;
  rsvpStatus: RsvpStatus;
  respondedAt: string | null;
}

export interface MeetingItem {
  id: string;
  projectId: string;
  title: string;
  date: string;
  time: string;
  startTime: string;
  endTime: string;
  category: string;
  meet: boolean;
  meetLink: string;
  description: string;
  status: "scheduled" | "cancelled";
  organizerId: string;
  attendees: MeetingAttendee[];
  createdAt: string;
}

export interface CalendarMeetingEvent {
  id: string;
  eventType: "meeting";
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: string;
  meet?: boolean;
  meetLink: string;
  description: string;
  status?: string;
  organizerId?: string;
  attendees?: MeetingAttendee[];
}

export interface CalendarTaskEvent {
  id: string;
  eventType: "task_deadline";
  title: string;
  date: string;
  priority: TaskPriority;
  assignee: string;
  isCompleted: boolean;
  column: number;
}

export type CalendarEventItem = CalendarMeetingEvent | CalendarTaskEvent;

export interface UnifiedCalendarResponse {
  projectId: string;
  view: string;
  onlyMyTasks: boolean;
  meetingCount: number;
  taskDeadlineCount: number;
  events: CalendarEventItem[];
}

export interface ProjectOverviewReport {
  project_id: string;
  project_name: string;
  reference_date: string;
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks: number;
  overdue_tasks_count: number;
  completion_rate: number;
  status_breakdown: {
    column_index: number;
    column_key: string;
    column_title: string;
    task_count: number;
  }[];
  overdue_tasks: {
    id: string;
    title: string;
    assignee: string;
    deadline: string;
    priority: TaskPriority;
    column: number;
  }[];
  member_contributions: {
    user_id: string;
    full_name: string;
    role: ProjectRole;
    assigned_tasks: number;
    completed_tasks: number;
    overdue_tasks: number;
    messages_sent: number;
    meetings_accepted: number;
  }[];
}

export type WorkspaceInfo = WorkspaceSummary;
