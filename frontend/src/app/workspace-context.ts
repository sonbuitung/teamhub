// Shared project catalog state contract backed by TanStack Query and FastAPI.
import { createContext, useContext } from "react";
import type { ProjectSummary, WorkspaceSummary } from "./types";

export type CatalogQuickFilter = "all" | "favorites" | "archived";

export interface WorkspaceState {
  workspace: WorkspaceSummary;
  projects: ProjectSummary[];
  loading: boolean;
  catalogFilter: CatalogQuickFilter;
  setCatalogFilter: (filter: CatalogQuickFilter) => void;
  saveProject: (project: ProjectSummary, isEdit?: boolean) => Promise<ProjectSummary>;
  deleteProject: (id: string) => Promise<void>;
  joinProject: (inviteCode: string) => Promise<ProjectSummary>;
  toggleFavorite: (project: ProjectSummary) => Promise<void>;
  refreshProjects: () => Promise<void>;
}

export const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function useWorkspace(): WorkspaceState {
  const value = useContext(WorkspaceContext);
  if (!value)
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return value;
}
