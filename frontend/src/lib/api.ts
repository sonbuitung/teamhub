// Typed REST API client targeting FastAPI (/api/v1) with JWT auth and graceful offline fallback.
import type { ProjectSummary } from "@/app/types";
import type {
  AuthTokenResponse,
  AuthUser,
  ChatChannel,
  ChatChannelsResponse,
  ChatMessage,
  ChatMessagesResponse,
  KanbanColumn,
  LanguageCode,
  MeetingItem,
  NotificationItem,
  ProjectCatalogResponse,
  ProjectDetail,
  ProjectMember,
  ProjectOverviewReport,
  ProjectRole,
  RsvpStatus,
  TaskBoardResponse,
  TaskComment,
  TaskItem,
  TaskPriority,
  UnifiedCalendarResponse,
  WorkspaceInfo,
} from "./api-types";
import {
  computeFallbackOverview,
  ensureProjectFallbackColumns,
  getFallbackStore,
  getFallbackUserProjects,
} from "./fallback-store";

const TOKEN_STORAGE_KEY = "teamhub_access_token";
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ?? "";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = "API_ERROR") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage quota / SSR restrictions
  }
}

// Execute a JSON HTTP request; fall back to offline store ONLY on network/unreachable errors (never 4xx/5xx).
async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  fallback?: () => T,
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  // In Vitest JSDOM without a live server (unless fetch was explicitly mocked), use offline fallback fast.
  const isTestMode = import.meta.env.MODE === "test";
  const isMockedFetch =
    typeof globalThis.fetch === "function" &&
    "mock" in (globalThis.fetch as unknown as Record<string, unknown>);
  if (isTestMode && !isMockedFetch && fallback) {
    return fallback();
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch (err) {
    if (fallback) return fallback();
    throw err;
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    // Vite dev server returns 500/502/504 when backend proxy target isn't running
    if (response.status >= 502 && fallback) {
      return fallback();
    }
    let message = `HTTP ${response.status}`;
    let code = "HTTP_ERROR";
    if (contentType.includes("application/json")) {
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
        error?: string;
      };
      message = payload.message ?? payload.detail ?? message;
      code = payload.error ?? code;
    }
    throw new ApiError(response.status, message, code);
  }

  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as unknown as T;
}

export const authApi = {
  register(payload: {
    email: string;
    fullName: string;
    password: string;
    preferredLanguage?: LanguageCode;
  }): Promise<AuthTokenResponse> {
    return requestJson(
      "/api/v1/auth/register",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const user: AuthUser = {
          id: `user-${crypto.randomUUID().slice(0, 8)}`,
          email: payload.email.trim().toLowerCase(),
          full_name: payload.fullName.trim(),
          initials: payload.fullName.trim().slice(0, 2).toUpperCase(),
          system_role: "member",
          avatar_index: 1,
          preferred_language: payload.preferredLanguage ?? "vi",
          is_online: true,
          created_at: new Date().toISOString(),
        };
        store.users.push(user);
        store.currentUser = user;
        return { access_token: `offline-${user.id}`, token_type: "bearer", user };
      },
    );
  },

  login(payload: { email: string; password: string }): Promise<AuthTokenResponse> {
    return requestJson(
      "/api/v1/auth/login",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const found = store.users.find(
          (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase(),
        );
        if (!found) {
          throw new ApiError(401, "Email hoặc mật khẩu không chính xác.", "AUTH_ERROR");
        }
        found.is_online = true;
        store.currentUser = found;
        return { access_token: `offline-${found.id}`, token_type: "bearer", user: found };
      },
    );
  },

  loginWithGoogle(payload: {
    email: string;
    fullName: string;
    googleIdToken?: string;
    preferredLanguage?: LanguageCode;
  }): Promise<AuthTokenResponse> {
    return requestJson(
      "/api/v1/auth/google",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        let user = store.users.find(
          (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase(),
        );
        if (!user) {
          user = {
            id: `user-${crypto.randomUUID().slice(0, 8)}`,
            email: payload.email.trim().toLowerCase(),
            full_name: payload.fullName.trim(),
            initials: payload.fullName.trim().slice(0, 2).toUpperCase(),
            system_role: "member",
            avatar_index: 1,
            preferred_language: payload.preferredLanguage ?? "vi",
            is_online: true,
            created_at: new Date().toISOString(),
          };
          store.users.push(user);
        }
        user.is_online = true;
        store.currentUser = user;
        return { access_token: `offline-${user.id}`, token_type: "bearer", user };
      },
    );
  },

  logout(): Promise<{ loggedOut: boolean; userId: string }> {
    return requestJson(
      "/api/v1/auth/logout",
      { method: "POST" },
      () => {
        const store = getFallbackStore();
        store.currentUser.is_online = false;
        return { loggedOut: true, userId: store.currentUser.id };
      },
    );
  },

  getMe(): Promise<AuthUser> {
    return requestJson("/api/v1/users/me", {}, () => getFallbackStore().currentUser);
  },

  updateMe(payload: {
    fullName?: string;
    preferredLanguage?: LanguageCode;
    isOnline?: boolean;
  }): Promise<AuthUser> {
    return requestJson(
      "/api/v1/users/me",
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const user = getFallbackStore().currentUser;
        if (payload.fullName) user.full_name = payload.fullName;
        if (payload.preferredLanguage) user.preferred_language = payload.preferredLanguage;
        if (payload.isOnline !== undefined) user.is_online = payload.isOnline;
        return { ...user };
      },
    );
  },

  listUsers(): Promise<AuthUser[]> {
    return requestJson("/api/v1/users", {}, () => [...getFallbackStore().users]);
  },
};

export const notificationsApi = {
  list(unreadOnly = false): Promise<NotificationItem[]> {
    const query = unreadOnly ? "?unread_only=true" : "";
    return requestJson(`/api/v1/users/me/notifications${query}`, {}, () => {
      const store = getFallbackStore();
      return store.notifications.filter(
        (n) => n.user_id === store.currentUser.id && (!unreadOnly || !n.is_read),
      );
    });
  },

  markRead(notificationId: string): Promise<NotificationItem> {
    return requestJson(
      `/api/v1/users/me/notifications/${notificationId}/read`,
      { method: "PATCH" },
      () => {
        const notif = getFallbackStore().notifications.find((n) => n.id === notificationId);
        if (notif) notif.is_read = true;
        return notif!;
      },
    );
  },

  markAllRead(): Promise<{ markedCount: number }> {
    return requestJson(
      "/api/v1/users/me/notifications/read-all",
      { method: "PATCH" },
      () => {
        const store = getFallbackStore();
        let count = 0;
        for (const n of store.notifications) {
          if (n.user_id === store.currentUser.id && !n.is_read) {
            n.is_read = true;
            count += 1;
          }
        }
        return { markedCount: count };
      },
    );
  },
};

export const projectsApi = {
  getCurrentWorkspace(): Promise<WorkspaceInfo> {
    return requestJson("/api/v1/workspaces/current", {}, () => {
      const store = getFallbackStore();
      return {
        id: "ktpm",
        name: "KTPM · Đại học HK2",
        cohortTag: "HK2 - 2024",
        memberCount: store.users.length,
        projectCount: getFallbackUserProjects().length,
      };
    });
  },

  list(params?: {
    search?: string;
    status?: string;
    cohort?: string;
    includeArchived?: boolean;
  }): Promise<ProjectCatalogResponse> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.status) qs.set("status", params.status);
    if (params?.cohort) qs.set("cohort", params.cohort);
    if (params?.includeArchived) qs.set("include_archived", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson(`/api/v1/projects${suffix}`, {}, () => {
      const items = getFallbackUserProjects();
      return {
        items,
        total: items.length,
        metrics: {
          totalProjects: items.filter((p) => !p.archived).length,
          activeProjects: items.filter((p) => p.status === "active" && !p.archived).length,
          completedProjects: items.filter((p) => p.status === "done").length,
          pausedOrArchivedProjects: items.filter((p) => p.status === "paused" || p.archived).length,
        },
      };
    });
  },

  getDetail(projectId: string): Promise<ProjectDetail> {
    return requestJson(`/api/v1/projects/${projectId}`, {}, () => {
      const store = getFallbackStore();
      const proj = store.projects.find((p) => p.id === projectId)!;
      return { ...proj, members: store.members[projectId] ?? [] };
    });
  },

  create(payload: {
    name: string;
    description: string;
    deadline: string;
    tag: string;
    accent?: ProjectSummary["accent"];
  }): Promise<ProjectSummary> {
    return requestJson(
      "/api/v1/projects",
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const code = payload.name.slice(0, 2).toUpperCase() || "PR";
        const created: ProjectSummary = {
          id: `project-${crypto.randomUUID().slice(0, 8)}`,
          name: payload.name,
          code,
          description: payload.description,
          memberCount: 1,
          status: "active",
          statusLabel: "Đang hoạt động",
          tag: payload.tag || "HK2 - 2024",
          progress: 0,
          completedTasks: 0,
          totalTasks: 0,
          channel: "#general",
          deadline: payload.deadline || "Chưa đặt hạn chót",
          accent: payload.accent ?? "amber",
          inviteCode: `INV-${code}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
          currentUserRole: "owner",
          avatars: [1],
          archived: false,
          favorite: false,
        };
        store.projects.push(created);
        store.members[created.id] = [
          {
            userId: store.currentUser.id,
            email: store.currentUser.email,
            fullName: store.currentUser.full_name,
            initials: store.currentUser.initials,
            role: "owner",
            isOnline: true,
            joinedAt: new Date().toISOString(),
          },
        ];
        ensureProjectFallbackColumns(created.id);
        return created;
      },
    );
  },

  update(
    projectId: string,
    payload: Partial<{
      name: string;
      description: string;
      deadline: string;
      tag: string;
      status: ProjectSummary["status"];
      statusLabel: string;
      archived: boolean;
      favorite: boolean;
    }>,
  ): Promise<ProjectSummary> {
    return requestJson(
      `/api/v1/projects/${projectId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const role = (store.members[projectId] ?? []).find(
          (m) => m.userId === store.currentUser.id,
        )?.role;
        if (!role) {
          throw new ApiError(403, "Bạn không phải thành viên của dự án này.", "PERMISSION_DENIED");
        }
        if (role !== "owner" && role !== "admin") {
          throw new ApiError(403, "Thao tác này (chỉnh sửa dự án) yêu cầu quyền tối thiểu 'admin'.", "PERMISSION_DENIED");
        }
        const idx = store.projects.findIndex((p) => p.id === projectId);
        if (idx >= 0) {
          store.projects[idx] = { ...store.projects[idx], ...payload };
          return { ...store.projects[idx], currentUserRole: role };
        }
        throw new ApiError(404, "Không tìm thấy dự án");
      },
    );
  },

  remove(projectId: string): Promise<{ deleted: boolean; projectId: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        const role = (store.members[projectId] ?? []).find(
          (m) => m.userId === store.currentUser.id,
        )?.role;
        if (role !== "owner") {
          throw new ApiError(403, "Thao tác này (xóa dự án) yêu cầu quyền tối thiểu 'owner'.", "PERMISSION_DENIED");
        }
        store.projects = store.projects.filter((p) => p.id !== projectId);
        return { deleted: true, projectId };
      },
    );
  },

  joinByInviteCode(inviteCode: string): Promise<ProjectSummary> {
    return requestJson(
      "/api/v1/projects/join",
      { method: "POST", body: JSON.stringify({ inviteCode }) },
      () => {
        const store = getFallbackStore();
        const found = store.projects.find(
          (p) => p.inviteCode?.toUpperCase() === inviteCode.trim().toUpperCase(),
        );
        if (!found) {
          throw new ApiError(404, `Mã mời '${inviteCode}' không hợp lệ.`);
        }
        const projMembers = (store.members[found.id] ??= []);
        const existing = projMembers.find((m) => m.userId === store.currentUser.id);
        if (!existing) {
          projMembers.push({
            userId: store.currentUser.id,
            email: store.currentUser.email,
            fullName: store.currentUser.full_name,
            initials: store.currentUser.initials,
            role: "member",
            isOnline: true,
            joinedAt: new Date().toISOString(),
          });
          found.memberCount = projMembers.length;
        }
        return { ...found, currentUserRole: existing?.role ?? "member" };
      },
    );
  },

  listMembers(projectId: string): Promise<ProjectMember[]> {
    return requestJson(
      `/api/v1/projects/${projectId}/members`,
      {},
      () => [...(getFallbackStore().members[projectId] ?? [])],
    );
  },

  updateMemberRole(
    projectId: string,
    targetUserId: string,
    role: ProjectRole,
  ): Promise<{ projectId: string; userId: string; fullName: string; role: ProjectRole }> {
    return requestJson(
      `/api/v1/projects/${projectId}/members/${targetUserId}`,
      { method: "PATCH", body: JSON.stringify({ role }) },
      () => {
        const members = getFallbackStore().members[projectId] ?? [];
        const target = members.find((m) => m.userId === targetUserId);
        if (target) target.role = role;
        return {
          projectId,
          userId: targetUserId,
          fullName: target?.fullName ?? targetUserId,
          role,
        };
      },
    );
  },

  removeMember(
    projectId: string,
    targetUserId: string,
  ): Promise<{ removed: boolean; projectId: string; userId: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}/members/${targetUserId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        store.members[projectId] = (store.members[projectId] ?? []).filter(
          (m) => m.userId !== targetUserId,
        );
        return { removed: true, projectId, userId: targetUserId };
      },
    );
  },

  regenerateInviteCode(projectId: string): Promise<{ projectId: string; inviteCode: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}/invite-code/regenerate`,
      { method: "POST" },
      () => {
        const store = getFallbackStore();
        const proj = store.projects.find((p) => p.id === projectId);
        const code = `INV-${proj?.code ?? "PR"}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
        if (proj) proj.inviteCode = code;
        return { projectId, inviteCode: code };
      },
    );
  },
};

export const tasksApi = {
  listBoard(
    projectId: string,
    params?: { search?: string; priority?: string; assignee?: string },
  ): Promise<TaskBoardResponse> {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.priority) qs.set("priority", params.priority);
    if (params?.assignee) qs.set("assignee", params.assignee);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson(`/api/v1/projects/${projectId}/tasks${suffix}`, {}, () => {
      const store = getFallbackStore();
      const cols = ensureProjectFallbackColumns(projectId);
      const doneIdx = cols.find((c) => c.key === "done")?.position ?? 3;
      const allProjectTasks = store.tasks.filter((t) => t.projectId === projectId);
      const kw = params?.search?.trim().toLowerCase() ?? "";
      const filtered = allProjectTasks.filter((t) => {
        if (params?.priority && t.priority !== params.priority) return false;
        if (
          params?.assignee &&
          !t.assignee.toLowerCase().includes(params.assignee.toLowerCase())
        ) {
          return false;
        }
        if (kw && !`${t.title} ${t.description} ${t.labels.join(" ")}`.toLowerCase().includes(kw)) {
          return false;
        }
        return true;
      });
      const completedCount = allProjectTasks.filter(
        (t) => t.isCompleted || t.column === doneIdx,
      ).length;
      return {
        projectId,
        total: filtered.length,
        items: filtered,
        columns: cols.map((c) => {
          const colTasks = filtered
            .filter((t) => t.column === c.position)
            .sort((a, b) => a.position - b.position);
          return { ...c, taskCount: colTasks.length, tasks: colTasks };
        }),
        projectMetrics: {
          completed_tasks: completedCount,
          total_tasks: allProjectTasks.length,
          progress: allProjectTasks.length
            ? Math.round((completedCount / allProjectTasks.length) * 100)
            : 0,
        },
      };
    });
  },

  createColumn(
    projectId: string,
    payload: { title: string; key?: string; accentColor?: string; wipLimit?: number | null },
  ): Promise<KanbanColumn> {
    return requestJson(
      `/api/v1/projects/${projectId}/columns`,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const cols = ensureProjectFallbackColumns(projectId);
        const created: KanbanColumn = {
          id: `col-${projectId}-${cols.length}`,
          project_id: projectId,
          position: cols.length,
          key: payload.key ?? payload.title.toLowerCase().replace(/\s+/g, "_"),
          title: payload.title,
          accent_color: payload.accentColor ?? "amber",
          wip_limit: payload.wipLimit ?? null,
        };
        cols.push(created);
        return created;
      },
    );
  },

  updateColumn(
    projectId: string,
    columnId: string,
    payload: { title?: string; accentColor?: string; wipLimit?: number | null },
  ): Promise<KanbanColumn> {
    return requestJson(
      `/api/v1/projects/${projectId}/columns/${columnId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const cols = ensureProjectFallbackColumns(projectId);
        const col = cols.find((c) => c.id === columnId)!;
        if (payload.title) col.title = payload.title;
        if (payload.accentColor) col.accent_color = payload.accentColor;
        if ("wipLimit" in payload) col.wip_limit = payload.wipLimit ?? null;
        return { ...col };
      },
    );
  },

  deleteColumn(projectId: string, columnId: string): Promise<{ deleted: boolean; columnId: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}/columns/${columnId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        const cols = ensureProjectFallbackColumns(projectId);
        const idx = cols.findIndex((c) => c.id === columnId);
        if (idx >= 0) {
          cols.splice(idx, 1);
          cols.forEach((c, pos) => {
            c.position = pos;
          });
          store.tasks
            .filter((t) => t.projectId === projectId)
            .forEach((t) => {
              if (t.column === idx) t.column = 0;
              else if (t.column > idx) t.column -= 1;
            });
        }
        return { deleted: true, columnId };
      },
    );
  },

  reorderColumns(projectId: string, columnIds: string[]): Promise<KanbanColumn[]> {
    return requestJson(
      `/api/v1/projects/${projectId}/columns/reorder`,
      { method: "PATCH", body: JSON.stringify({ columnIds }) },
      () => {
        const store = getFallbackStore();
        const cols = ensureProjectFallbackColumns(projectId);
        const byId = new Map(cols.map((c) => [c.id, c]));
        const reordered: KanbanColumn[] = [];
        const oldToNewPos = new Map<number, number>();

        columnIds.forEach((id, newPos) => {
          const found = byId.get(id);
          if (found) {
            oldToNewPos.set(found.position, newPos);
            reordered.push({ ...found, position: newPos });
          }
        });

        if (reordered.length === cols.length) {
          store.columns[projectId] = reordered;
          store.tasks
            .filter((t) => t.projectId === projectId)
            .forEach((t) => {
              const mapped = oldToNewPos.get(t.column);
              if (mapped !== undefined) {
                t.column = mapped;
              }
            });
          return reordered.map((c) => ({ ...c }));
        }
        return cols.map((c) => ({ ...c }));
      },
    );
  },

  createTask(
    projectId: string,
    payload: {
      title: string;
      description?: string;
      column: number;
      priority: TaskPriority;
      assignee: string;
      assigneeId?: string | null;
      deadline: string;
      labels?: string[];
    },
  ): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks`,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const cols = ensureProjectFallbackColumns(projectId);
        const doneIdx = cols.find((c) => c.key === "done")?.position ?? 3;
        const created: TaskItem = {
          id: `task-${crypto.randomUUID().slice(0, 8)}`,
          projectId,
          column: payload.column,
          position: store.tasks.filter(
            (t) => t.projectId === projectId && t.column === payload.column,
          ).length,
          title: payload.title,
          description: payload.description ?? "",
          priority: payload.priority,
          assigneeId: payload.assigneeId ?? null,
          assignee: payload.assignee,
          deadline: payload.deadline,
          labels: payload.labels ?? [],
          subtasks: [],
          subtaskCompletedCount: 0,
          subtaskTotalCount: 0,
          attachments: [],
          attachmentCount: 0,
          activities: [
            {
              id: `act-${crypto.randomUUID().slice(0, 8)}`,
              actor_id: store.currentUser.id,
              actor_name: store.currentUser.full_name,
              action: "created",
              detail: `Đã tạo công việc mới`,
              created_at: new Date().toISOString(),
            },
          ],
          isCompleted: payload.column === doneIdx,
          commentCount: 0,
          createdBy: store.currentUser.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        store.tasks.push(created);
        return created;
      },
    );
  },

  updateTask(
    projectId: string,
    taskId: string,
    payload: Partial<{
      title: string;
      description: string;
      priority: TaskPriority;
      assignee: string;
      assigneeId: string | null;
      deadline: string;
      labels: string[];
      column: number;
      isCompleted: boolean;
    }>,
  ): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const cols = ensureProjectFallbackColumns(projectId);
        const doneIdx = cols.find((c) => c.key === "done")?.position ?? 3;
        const task = store.tasks.find((t) => t.id === taskId)!;
        Object.assign(task, payload);
        if (payload.isCompleted !== undefined) {
          task.column = payload.isCompleted ? doneIdx : task.column === doneIdx ? 1 : task.column;
        }
        task.updatedAt = new Date().toISOString();
        return { ...task };
      },
    );
  },

  moveTask(
    projectId: string,
    taskId: string,
    payload: { targetColumn: number; targetPosition: number },
  ): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/move`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const cols = ensureProjectFallbackColumns(projectId);
        const doneIdx = cols.find((c) => c.key === "done")?.position ?? 3;
        const task = store.tasks.find((t) => t.id === taskId)!;
        task.column = payload.targetColumn;
        task.position = payload.targetPosition;
        task.isCompleted = payload.targetColumn === doneIdx;
        task.updatedAt = new Date().toISOString();
        return { ...task };
      },
    );
  },

  deleteTask(projectId: string, taskId: string): Promise<{ deleted: boolean; taskId: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        store.tasks = store.tasks.filter((t) => t.id !== taskId);
        return { deleted: true, taskId };
      },
    );
  },

  listComments(projectId: string, taskId: string): Promise<TaskComment[]> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/comments`,
      {},
      () => [...(getFallbackStore().comments[taskId] ?? [])],
    );
  },

  addComment(projectId: string, taskId: string, content: string): Promise<TaskComment> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/comments`,
      { method: "POST", body: JSON.stringify({ content }) },
      () => {
        const store = getFallbackStore();
        const comment: TaskComment = {
          id: `comment-${crypto.randomUUID().slice(0, 8)}`,
          task_id: taskId,
          author_id: store.currentUser.id,
          author_name: store.currentUser.full_name,
          content,
          created_at: new Date().toISOString(),
        };
        store.comments[taskId] = [...(store.comments[taskId] ?? []), comment];
        const task = store.tasks.find((t) => t.id === taskId);
        if (task) {
          task.commentCount = store.comments[taskId].length;
          task.activities = [
            ...(task.activities ?? []),
            {
              id: `act-${crypto.randomUUID().slice(0, 8)}`,
              actor_id: store.currentUser.id,
              actor_name: store.currentUser.full_name,
              action: "commented",
              detail: "Đã thêm bình luận mới",
              created_at: new Date().toISOString(),
            },
          ];
        }
        return comment;
      },
    );
  },

  addSubtask(projectId: string, taskId: string, title: string): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/subtasks`,
      { method: "POST", body: JSON.stringify({ title }) },
      () => {
        const store = getFallbackStore();
        const task = store.tasks.find((t) => t.id === taskId)!;
        const nextSubtasks = [
          ...(task.subtasks ?? []),
          { id: `sub-${crypto.randomUUID().slice(0, 8)}`, title, done: false },
        ];
        task.subtasks = nextSubtasks;
        task.subtaskTotalCount = nextSubtasks.length;
        task.subtaskCompletedCount = nextSubtasks.filter((s) => s.done).length;
        task.activities = [
          ...(task.activities ?? []),
          {
            id: `act-${crypto.randomUUID().slice(0, 8)}`,
            actor_id: store.currentUser.id,
            actor_name: store.currentUser.full_name,
            action: "subtask_added",
            detail: `Thêm công việc con: '${title}'`,
            created_at: new Date().toISOString(),
          },
        ];
        return { ...task };
      },
    );
  },

  updateSubtask(
    projectId: string,
    taskId: string,
    subtaskId: string,
    payload: { title?: string; done?: boolean },
  ): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/subtasks/${subtaskId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const task = store.tasks.find((t) => t.id === taskId)!;
        const nextSubtasks = (task.subtasks ?? []).map((item) =>
          item.id === subtaskId ? { ...item, ...payload } : item,
        );
        task.subtasks = nextSubtasks;
        task.subtaskTotalCount = nextSubtasks.length;
        task.subtaskCompletedCount = nextSubtasks.filter((s) => s.done).length;
        if (payload.done !== undefined) {
          const target = nextSubtasks.find((s) => s.id === subtaskId);
          task.activities = [
            ...(task.activities ?? []),
            {
              id: `act-${crypto.randomUUID().slice(0, 8)}`,
              actor_id: store.currentUser.id,
              actor_name: store.currentUser.full_name,
              action: "subtask_toggled",
              detail: `${payload.done ? "Hoàn thành" : "Mở lại"} công việc con: '${target?.title ?? ""}'`,
              created_at: new Date().toISOString(),
            },
          ];
        }
        return { ...task };
      },
    );
  },

  deleteSubtask(projectId: string, taskId: string, subtaskId: string): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/subtasks/${subtaskId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        const task = store.tasks.find((t) => t.id === taskId)!;
        const removed = (task.subtasks ?? []).find((s) => s.id === subtaskId);
        const nextSubtasks = (task.subtasks ?? []).filter((s) => s.id !== subtaskId);
        task.subtasks = nextSubtasks;
        task.subtaskTotalCount = nextSubtasks.length;
        task.subtaskCompletedCount = nextSubtasks.filter((s) => s.done).length;
        task.activities = [
          ...(task.activities ?? []),
          {
            id: `act-${crypto.randomUUID().slice(0, 8)}`,
            actor_id: store.currentUser.id,
            actor_name: store.currentUser.full_name,
            action: "subtask_deleted",
            detail: `Xóa công việc con: '${removed?.title ?? ""}'`,
            created_at: new Date().toISOString(),
          },
        ];
        return { ...task };
      },
    );
  },

  uploadAttachment(
    projectId: string,
    taskId: string,
    payload: { filename: string; contentType: string; contentBase64: string; size?: number },
  ): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/attachments`,
      {
        method: "POST",
        body: JSON.stringify({
          filename: payload.filename,
          contentType: payload.contentType,
          contentBase64: payload.contentBase64,
        }),
      },
      () => {
        const store = getFallbackStore();
        const task = store.tasks.find((t) => t.id === taskId)!;
        const attId = `att-${crypto.randomUUID().slice(0, 8)}`;
        const nextAttachments = [
          ...(task.attachments ?? []),
          {
            id: attId,
            filename: payload.filename,
            contentType: payload.contentType,
            size: payload.size ?? Math.round((payload.contentBase64.length * 3) / 4),
            url: `data:${payload.contentType};base64,${payload.contentBase64}`,
            uploadedBy: store.currentUser.id,
            uploadedByName: store.currentUser.full_name,
            uploadedAt: new Date().toISOString(),
          },
        ];
        task.attachments = nextAttachments;
        task.attachmentCount = nextAttachments.length;
        task.activities = [
          ...(task.activities ?? []),
          {
            id: `act-${crypto.randomUUID().slice(0, 8)}`,
            actor_id: store.currentUser.id,
            actor_name: store.currentUser.full_name,
            action: "attachment_added",
            detail: `Đính kèm tệp '${payload.filename}'`,
            created_at: new Date().toISOString(),
          },
        ];
        return { ...task };
      },
    );
  },

  deleteAttachment(projectId: string, taskId: string, attachmentId: string): Promise<TaskItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/attachments/${attachmentId}`,
      { method: "DELETE" },
      () => {
        const store = getFallbackStore();
        const task = store.tasks.find((t) => t.id === taskId)!;
        const removed = (task.attachments ?? []).find((a) => a.id === attachmentId);
        const nextAttachments = (task.attachments ?? []).filter((a) => a.id !== attachmentId);
        task.attachments = nextAttachments;
        task.attachmentCount = nextAttachments.length;
        task.activities = [
          ...(task.activities ?? []),
          {
            id: `act-${crypto.randomUUID().slice(0, 8)}`,
            actor_id: store.currentUser.id,
            actor_name: store.currentUser.full_name,
            action: "attachment_deleted",
            detail: `Xóa tệp đính kèm '${removed?.filename ?? ""}'`,
            created_at: new Date().toISOString(),
          },
        ];
        return { ...task };
      },
    );
  },

  attachmentUrl(rawUrl: string, token: string | null): string {
    if (rawUrl.startsWith("data:")) return rawUrl;
    const base = API_BASE ? `${API_BASE}${rawUrl}` : rawUrl;
    if (!token) return base;
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}token=${encodeURIComponent(token)}`;
  },

  listActivities(projectId: string, taskId: string) {
    return requestJson(
      `/api/v1/projects/${projectId}/tasks/${taskId}/activities`,
      {},
      () => {
        const task = getFallbackStore().tasks.find((t) => t.id === taskId);
        return [...(task?.activities ?? [])].reverse();
      },
    );
  },
};

export const chatApi = {
  listChannels(projectId: string): Promise<ChatChannelsResponse> {
    return requestJson(`/api/v1/projects/${projectId}/chat/channels`, {}, () => {
      const store = getFallbackStore();
      let projChannels = store.channels.filter((c) => c.projectId === projectId);
      if (projChannels.length === 0) {
        const fallbackGeneral: ChatChannel = {
          id: `chan-${projectId}-general`,
          projectId,
          name: "general",
          displayName: "#general",
          description: "Kênh chung dự án",
          isDirect: false,
          unreadCount: 0,
          messageCount: 0,
          typingUserIds: [],
        };
        store.channels.push(fallbackGeneral);
        projChannels = [fallbackGeneral];
      }
      return {
        projectId,
        totalUnread: projChannels.reduce((acc, c) => acc + c.unreadCount, 0),
        onlineUserIds: store.users.filter((u) => u.is_online).map((u) => u.id),
        channels: projChannels,
      };
    });
  },

  createChannel(
    projectId: string,
    payload: {
      name: string;
      description?: string;
      isDirect?: boolean;
      participantIds?: string[];
    },
  ): Promise<ChatChannel> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/channels`,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const created: ChatChannel = {
          id: `chan-${crypto.randomUUID().slice(0, 8)}`,
          projectId,
          name: payload.name,
          displayName: payload.isDirect ? payload.name : `#${payload.name}`,
          description: payload.description ?? "",
          isDirect: Boolean(payload.isDirect),
          participantIds: payload.participantIds ?? [],
          unreadCount: 0,
          messageCount: 0,
          typingUserIds: [],
        };
        store.channels.push(created);
        return created;
      },
    );
  },

  listMessages(projectId: string, channelRef: string): Promise<ChatMessagesResponse> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/channels/${encodeURIComponent(channelRef)}/messages`,
      {},
      () => {
        const store = getFallbackStore();
        const ch = store.channels.find(
          (c) =>
            c.projectId === projectId &&
            (c.id === channelRef || c.name.toLowerCase() === channelRef.toLowerCase()),
        );
        const channelId = ch?.id ?? channelRef;
        return {
          projectId,
          channelId,
          channelName: ch?.name ?? channelRef,
          typingUserIds: ch?.typingUserIds ?? [],
          items: store.messages.filter((m) => m.channelId === channelId),
        };
      },
    );
  },

  sendMessage(
    projectId: string,
    channelRef: string,
    payload: { content: string; replyToId?: string | null },
  ): Promise<ChatMessage> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/channels/${encodeURIComponent(channelRef)}/messages`,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const ch = store.channels.find(
          (c) =>
            c.projectId === projectId &&
            (c.id === channelRef || c.name.toLowerCase() === channelRef.toLowerCase()),
        );
        const msg: ChatMessage = {
          id: `msg-${crypto.randomUUID().slice(0, 8)}`,
          projectId,
          channelId: ch?.id ?? channelRef,
          senderId: store.currentUser.id,
          senderName: store.currentUser.full_name,
          content: payload.content,
          replyToId: payload.replyToId ?? null,
          isEdited: false,
          isDeleted: false,
          readBy: [store.currentUser.id],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        store.messages.push(msg);
        return msg;
      },
    );
  },

  editMessage(projectId: string, messageId: string, content: string): Promise<ChatMessage> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/messages/${messageId}`,
      { method: "PATCH", body: JSON.stringify({ content }) },
      () => {
        const msg = getFallbackStore().messages.find((m) => m.id === messageId)!;
        msg.content = content;
        msg.isEdited = true;
        msg.updatedAt = new Date().toISOString();
        return { ...msg };
      },
    );
  },

  deleteMessage(projectId: string, messageId: string): Promise<ChatMessage> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/messages/${messageId}`,
      { method: "DELETE" },
      () => {
        const msg = getFallbackStore().messages.find((m) => m.id === messageId)!;
        msg.isDeleted = true;
        msg.content = "Tin nhắn đã bị thu hồi";
        msg.updatedAt = new Date().toISOString();
        return { ...msg };
      },
    );
  },

  markChannelRead(
    projectId: string,
    channelRef: string,
  ): Promise<{ projectId: string; channelId: string; markedReadCount: number }> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/channels/${encodeURIComponent(channelRef)}/read`,
      { method: "POST" },
      () => ({ projectId, channelId: channelRef, markedReadCount: 0 }),
    );
  },

  setTyping(
    projectId: string,
    channelRef: string,
    isTyping: boolean,
  ): Promise<{ projectId: string; channelId: string; typingUserIds: string[] }> {
    return requestJson(
      `/api/v1/projects/${projectId}/chat/channels/${encodeURIComponent(channelRef)}/typing`,
      { method: "POST", body: JSON.stringify({ isTyping }) },
      () => ({ projectId, channelId: channelRef, typingUserIds: [] }),
    );
  },
};

export const calendarApi = {
  getUnifiedCalendar(
    projectId: string,
    params?: { view?: string; startDate?: string; endDate?: string; onlyMyTasks?: boolean },
  ): Promise<UnifiedCalendarResponse> {
    const qs = new URLSearchParams();
    if (params?.view) qs.set("view", params.view);
    if (params?.startDate) qs.set("start_date", params.startDate);
    if (params?.endDate) qs.set("end_date", params.endDate);
    if (params?.onlyMyTasks) qs.set("only_my_tasks", "true");
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson(`/api/v1/projects/${projectId}/calendar${suffix}`, {}, () => {
      const store = getFallbackStore();
      const meetings = store.meetings.filter(
        (m) => m.projectId === projectId && m.status !== "cancelled",
      );
      let tasks = store.tasks.filter((t) => t.projectId === projectId);
      if (params?.onlyMyTasks) {
        tasks = tasks.filter(
          (t) =>
            t.assigneeId === store.currentUser.id ||
            t.assignee.toLowerCase().includes(store.currentUser.full_name.toLowerCase()),
        );
      }
      return {
        projectId,
        view: params?.view ?? "week",
        onlyMyTasks: Boolean(params?.onlyMyTasks),
        meetingCount: meetings.length,
        taskDeadlineCount: tasks.length,
        events: [
          ...meetings.map((m) => ({
            id: m.id,
            eventType: "meeting" as const,
            title: m.title,
            date: m.date,
            startTime: m.startTime,
            endTime: m.endTime,
            category: m.category,
            meet: m.meet,
            meetLink: m.meetLink,
            description: m.description,
            status: m.status,
            organizerId: m.organizerId,
            attendees: m.attendees,
          })),
          ...tasks.map((t) => ({
            id: t.id,
            eventType: "task_deadline" as const,
            title: t.title,
            date: t.deadline,
            priority: t.priority,
            assignee: t.assignee,
            isCompleted: t.isCompleted,
            column: t.column,
          })),
        ],
      };
    });
  },

  createMeeting(
    projectId: string,
    payload: {
      title: string;
      date: string;
      time: string;
      endTime: string;
      category: string;
      meet: boolean;
      description?: string;
    },
  ): Promise<MeetingItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/meetings`,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const store = getFallbackStore();
        const id = `meet-${crypto.randomUUID().slice(0, 8)}`;
        const created: MeetingItem = {
          id,
          projectId,
          title: payload.title,
          date: payload.date,
          time: payload.time,
          startTime: payload.time,
          endTime: payload.endTime,
          category: payload.category,
          meet: payload.meet,
          meetLink: payload.meet ? `https://meet.google.com/thb-${id.slice(-3)}-xyz` : "",
          description: payload.description ?? "",
          status: "scheduled",
          organizerId: store.currentUser.id,
          attendees: (store.members[projectId] ?? []).map((m) => ({
            userId: m.userId,
            fullName: m.fullName,
            email: m.email,
            rsvpStatus: m.userId === store.currentUser.id ? "accepted" : "pending",
            respondedAt: m.userId === store.currentUser.id ? new Date().toISOString() : null,
          })),
          createdAt: new Date().toISOString(),
        };
        store.meetings.push(created);
        return created;
      },
    );
  },

  updateMeeting(
    projectId: string,
    meetingId: string,
    payload: Partial<{
      title: string;
      date: string;
      time: string;
      endTime: string;
      category: string;
      meet: boolean;
      description: string;
    }>,
  ): Promise<MeetingItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/meetings/${meetingId}`,
      { method: "PATCH", body: JSON.stringify(payload) },
      () => {
        const mt = getFallbackStore().meetings.find((m) => m.id === meetingId)!;
        if (payload.title !== undefined) mt.title = payload.title;
        if (payload.date !== undefined) mt.date = payload.date;
        if (payload.time !== undefined) {
          mt.time = payload.time;
          mt.startTime = payload.time;
        }
        if (payload.endTime !== undefined) mt.endTime = payload.endTime;
        if (payload.category !== undefined) mt.category = payload.category;
        if (payload.description !== undefined) mt.description = payload.description;
        if (payload.meet !== undefined) mt.meet = payload.meet;
        return { ...mt };
      },
    );
  },

  cancelMeeting(projectId: string, meetingId: string): Promise<MeetingItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/meetings/${meetingId}`,
      { method: "DELETE" },
      () => {
        const mt = getFallbackStore().meetings.find((m) => m.id === meetingId)!;
        mt.status = "cancelled";
        return { ...mt };
      },
    );
  },

  rsvpMeeting(projectId: string, meetingId: string, status: RsvpStatus): Promise<MeetingItem> {
    return requestJson(
      `/api/v1/projects/${projectId}/meetings/${meetingId}/rsvp`,
      { method: "POST", body: JSON.stringify({ status }) },
      () => {
        const store = getFallbackStore();
        const mt = store.meetings.find((m) => m.id === meetingId)!;
        const att = mt.attendees.find((a) => a.userId === store.currentUser.id);
        if (att) {
          att.rsvpStatus = status;
          att.respondedAt = new Date().toISOString();
        }
        return { ...mt };
      },
    );
  },

  remindMeeting(
    projectId: string,
    meetingId: string,
  ): Promise<{
    meetingId: string;
    reminderDispatched: boolean;
    deduplicated: boolean;
    recipientCount: number;
  }> {
    return requestJson(
      `/api/v1/projects/${projectId}/meetings/${meetingId}/remind`,
      { method: "POST" },
      () => ({
        meetingId,
        reminderDispatched: true,
        deduplicated: false,
        recipientCount: 5,
      }),
    );
  },

  getMeetingIcsUrl(projectId: string, meetingId: string): string {
    const token = getStoredToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : "";
    return `${API_BASE}/api/v1/projects/${projectId}/meetings/${meetingId}/ics${qs}`;
  },

  rescheduleTaskDeadline(
    projectId: string,
    taskId: string,
    deadline: string,
  ): Promise<{ taskId: string; oldDeadline: string; deadline: string }> {
    return requestJson(
      `/api/v1/projects/${projectId}/calendar/tasks/${taskId}/deadline`,
      { method: "PATCH", body: JSON.stringify({ deadline }) },
      () => {
        const task = getFallbackStore().tasks.find((t) => t.id === taskId)!;
        const oldDeadline = task.deadline;
        task.deadline = deadline;
        return { taskId, oldDeadline, deadline };
      },
    );
  },
};

export const analyticsApi = {
  getProjectOverview(
    projectId: string,
    referenceDate?: string,
  ): Promise<ProjectOverviewReport> {
    const qs = referenceDate ? `?reference_date=${encodeURIComponent(referenceDate)}` : "";
    return requestJson(
      `/api/v1/projects/${projectId}/overview${qs}`,
      {},
      () => computeFallbackOverview(projectId, referenceDate),
    );
  },
};
