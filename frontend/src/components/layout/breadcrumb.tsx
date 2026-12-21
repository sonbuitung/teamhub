// Breadcrumbs derive directly from the current URL.
import { useWorkspace } from "@/app/workspace-context";
import { Breadcrumb as Crumb, Text } from "@chakra-ui/react";
import { Link, useLocation, useParams } from "react-router-dom";
import { navigation } from "@/app/navigation";

export function Breadcrumb() {
  const { projects } = useWorkspace();
  const { projectId } = useParams();
  const { pathname } = useLocation();
  const project = projects.find((item) => item.id === projectId);
  const section = navigation.find(
    (item) => pathname === `/projects/${projectId}/${item.path}`,
  );
  const current =
    import.meta.env.DEV && pathname === "/dev/design-system"
      ? "Design system"
      : section?.label;
  const linkStyle = {
    color: "shell.muted",
    transition: "color 150ms ease",
    rounded: "sm",
    _hover: { color: "shell.amberText", textDecoration: "none" },
    _focusVisible: {
      outline: "2px solid",
      outlineColor: "shell.amber",
      outlineOffset: "2px",
      color: "shell.amberText",
    },
  } as const;

  return (
    <Crumb.Root
      aria-label="Đường dẫn"
      fontSize="12px"
      lineHeight="16px"
      minW="0"
      color="shell.muted"
    >
      <Crumb.List flexWrap="wrap" gap="2">
        <Crumb.Item>
          <Crumb.Link asChild {...linkStyle}>
            <Link to="/projects">{project ? "Dự án" : "Workspace"}</Link>
          </Crumb.Link>
        </Crumb.Item>
        {!project && !current && (
          <>
            <Crumb.Separator color="shell.subtle" />
            <Crumb.Item>
              <Text color="shell.amberText" fontWeight="600">
                Danh mục Dự án
              </Text>
            </Crumb.Item>
          </>
        )}
        {project && (
          <>
            <Crumb.Separator color="shell.subtle" />
            <Crumb.Item>
              <Crumb.Link asChild {...linkStyle}>
                <Link to={`/projects/${project.id}/board`}>{project.name}</Link>
              </Crumb.Link>
            </Crumb.Item>
          </>
        )}
        {current && (
          <>
            <Crumb.Separator color="shell.subtle" />
            <Crumb.Item>
              <Text color="shell.fg" fontWeight="600">
                {current}
              </Text>
            </Crumb.Item>
          </>
        )}
      </Crumb.List>
    </Crumb.Root>
  );
}
