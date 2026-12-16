// Route tree with Auth protection, VI/EN i18n, Workspace state, and project guards.
import { Flex, Text } from "@chakra-ui/react";
import { lazy, Suspense } from "react";
import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import { AppShell } from "@/components/layout/app-shell";
import type { AuthUser, LanguageCode } from "@/lib/api-types";
import { AuthPage } from "@/pages/auth-page";
import { CalendarPage } from "@/pages/calendar-page";
import { ChatPage } from "@/pages/chat-page";
import { KanbanPage } from "@/pages/kanban-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { ProjectPage } from "@/pages/project-page";
import { ProjectsPage } from "@/pages/projects-page";
import { useAuth } from "./auth-context";
import { AuthProvider, DEFAULT_DEMO_AUTH_USER } from "./auth-provider";
import { I18nProvider } from "./i18n-provider";
import { navigation } from "./navigation";
import { useWorkspace } from "./workspace-context";
import { WorkspaceProvider } from "./workspace-provider";

const DesignSystemPage = import.meta.env.DEV
  ? lazy(() => import("@/pages/design-system-page"))
  : null;

function RequireAuth() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <Flex minH="100vh" bg="shell.canvas" color="shell.muted" align="center" justify="center">
        <Text fontSize="13px">Đang khôi phục phiên đăng nhập…</Text>
      </Flex>
    );
  }
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  return <Outlet />;
}

function ProjectGuard() {
  const { projects, loading } = useWorkspace();
  const { projectId } = useParams();
  if (loading && projects.length === 0) {
    return (
      <Flex minH="60vh" align="center" justify="center" color="shell.muted">
        <Text fontSize="13px">Đang tải không gian dự án…</Text>
      </Flex>
    );
  }
  return projects.some((project) => project.id === projectId) ? (
    <Outlet />
  ) : (
    <NotFoundPage />
  );
}

// Remount feature-local state when switching between projects.
function ProjectFeature({ section }: { section: string }) {
  const { projectId } = useParams();
  if (section === "board") return <KanbanPage key={projectId} />;
  if (section === "chat") return <ChatPage key={projectId} />;
  if (section === "calendar") return <CalendarPage key={projectId} />;
  return <ProjectPage key={projectId} />;
}

function SyncedI18nApp() {
  const { isAuthenticated, updateProfile } = useAuth();
  const handleLangChange = (next: LanguageCode) => {
    if (isAuthenticated) {
      void updateProfile({ preferredLanguage: next }).catch(() => {
        // Non-blocking sync
      });
    }
  };
  return (
    <I18nProvider onLanguageChange={handleLangChange}>
      <WorkspaceProvider>
        <WorkspaceRoutes />
      </WorkspaceProvider>
    </I18nProvider>
  );
}

export function AppRoutes({
  initialUser,
}: {
  initialUser?: AuthUser | null;
} = {}) {
  // In Vitest mode, default to authenticated demo user unless explicitly passed null
  const resolvedInitial =
    initialUser !== undefined
      ? initialUser
      : import.meta.env.MODE === "test"
        ? DEFAULT_DEMO_AUTH_USER
        : undefined;

  return (
    <AuthProvider initialUser={resolvedInitial}>
      <SyncedI18nApp />
    </AuthProvider>
  );
}

function WorkspaceRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId" element={<ProjectGuard />}>
            <Route index element={<Navigate to="board" replace />} />
            {navigation.map((item) => (
              <Route
                key={item.path}
                path={item.path}
                element={<ProjectFeature section={item.path} />}
              />
            ))}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          {DesignSystemPage && (
            <Route
              path="dev/design-system"
              element={
                <Suspense fallback={<p>Đang tải bảng tham chiếu…</p>}>
                  <DesignSystemPage />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
