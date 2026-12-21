// Shared summaries used by shell navigation, workspace catalog, and demo fixtures.
import type { LucideIcon } from "lucide-react";

export interface WorkspaceSummary {
  id: string;
  name: string;
  memberCount: number;
  cohortTag?: string;
  projectCount?: number;
}

export interface ProjectSummary {
  id: string;
  workspaceId?: string;
  name: string;
  code: string;
  description: string;
  memberCount: number;
  status: "active" | "paused" | "done";
  statusLabel: string;
  tag: string;
  progress: number;
  completedTasks: number;
  totalTasks: number;
  channel: string;
  deadline: string;
  accent: "amber" | "sky" | "purple" | "emerald";
  inviteCode?: string;
  currentUserRole?: "owner" | "admin" | "member";
  avatars: number[];
  extraMembers?: number;
  archived?: boolean;
  favorite?: boolean;
}

export interface DemoUser {
  name: string;
  initials: string;
  role: string;
}

export interface NavigationItem {
  path: string;
  label: string;
  description: string;
  icon: LucideIcon;
}
