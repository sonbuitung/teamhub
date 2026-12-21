// Live workspace and project catalog store backed by FastAPI + TanStack Query (scoped to current user).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { projectsApi } from "@/lib/api";
import { getFallbackUserProjects } from "@/lib/fallback-store";
import { PROJECTS_QUERY_KEY, WORKSPACE_QUERY_KEY } from "@/lib/query-keys";
import { workspace as defaultWorkspace } from "@/mocks/workspace";
import { useAuth } from "./auth-context";
import type { ProjectSummary } from "./types";
import {
  WorkspaceContext,
  type CatalogQuickFilter,
} from "./workspace-context";

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { isAuthenticated, user } = useAuth();
  const [catalogFilter, setCatalogFilter] = useState<CatalogQuickFilter>("all");

  const workspaceQuery = useQuery({
    queryKey: WORKSPACE_QUERY_KEY,
    queryFn: () => projectsApi.getCurrentWorkspace(),
    enabled: isAuthenticated,
  });

  const projectsQuery = useQuery({
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: async () => {
      const res = await projectsApi.list({ includeArchived: true });
      return res.items;
    },
    enabled: isAuthenticated,
    initialData:
      import.meta.env.MODE === "test" && isAuthenticated && user
        ? () => getFallbackUserProjects(user.id)
        : undefined,
  });

  const projects = useMemo(
    () => (isAuthenticated ? (projectsQuery.data ?? []) : []),
    [isAuthenticated, projectsQuery.data],
  );
  const workspace = workspaceQuery.data ?? defaultWorkspace;

  const refreshProjects = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
  }, [queryClient]);

  const saveProject = useCallback(
    async (project: ProjectSummary, isEdit = false) => {
      const saved = isEdit
        ? await projectsApi.update(project.id, {
            name: project.name,
            description: project.description,
            deadline: project.deadline,
            tag: project.tag,
            status: project.status,
            statusLabel: project.statusLabel,
            archived: project.archived,
            favorite: project.favorite,
          })
        : await projectsApi.create({
            name: project.name,
            description: project.description,
            deadline: project.deadline,
            tag: project.tag,
            accent: project.accent,
          });

      queryClient.setQueryData<ProjectSummary[]>(PROJECTS_QUERY_KEY, (current = []) =>
        current.some((item) => item.id === saved.id)
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [...current, saved],
      );
      return saved;
    },
    [queryClient],
  );

  const deleteProject = useCallback(
    async (id: string) => {
      await projectsApi.remove(id);
      queryClient.setQueryData<ProjectSummary[]>(PROJECTS_QUERY_KEY, (current = []) =>
        current.filter((item) => item.id !== id),
      );
    },
    [queryClient],
  );

  const joinProject = useCallback(
    async (inviteCode: string) => {
      const joined = await projectsApi.joinByInviteCode(inviteCode);
      queryClient.setQueryData<ProjectSummary[]>(PROJECTS_QUERY_KEY, (current = []) =>
        current.some((item) => item.id === joined.id)
          ? current.map((item) => (item.id === joined.id ? joined : item))
          : [...current, joined],
      );
      return joined;
    },
    [queryClient],
  );

  const toggleFavorite = useCallback(
    async (project: ProjectSummary) => {
      const updated = await projectsApi.update(project.id, {
        favorite: !project.favorite,
      });
      queryClient.setQueryData<ProjectSummary[]>(PROJECTS_QUERY_KEY, (current = []) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({
      workspace,
      projects,
      loading: projectsQuery.isLoading,
      catalogFilter,
      setCatalogFilter,
      saveProject,
      deleteProject,
      joinProject,
      toggleFavorite,
      refreshProjects,
    }),
    [
      workspace,
      projects,
      projectsQuery.isLoading,
      catalogFilter,
      saveProject,
      deleteProject,
      joinProject,
      toggleFavorite,
      refreshProjects,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
