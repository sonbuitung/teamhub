// Stitch navigation shared by desktop sidebar, tablet rail and mobile drawer with live actions.
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  Menu,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { navigation } from "@/app/navigation";
import { MembersDialog } from "@/components/projects/members-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { ShellIcon } from "./shell-primitives";

const projectIcons = ["view_kanban", "chat", "calendar_month", "insights"];

// URL context selects the hub or project navigation while keeping identical control dimensions.
export function Sidebar({
  mobile = false,
  expanded = true,
  onNavigate,
}: {
  mobile?: boolean;
  expanded?: boolean;
  onNavigate?: () => void;
}) {
  const { projects, workspace, catalogFilter, setCatalogFilter } = useWorkspace();
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const { projectId } = useParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [membersOpen, setMembersOpen] = useState(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);

  const project = projects.find((item) => item.id === projectId);
  const hub = !project;
  const chat = pathname.endsWith("/chat");
  const activeBg = hub ? "shell.amberBg" : "shell.amber";
  const activeColor = hub ? "shell.amberText" : "shell.canvas";
  const showDetails = mobile || expanded;
  const detailDisplay = showDetails ? undefined : "none";
  const section =
    navigation.find((item) => pathname.endsWith(`/${item.path}`))?.path ??
    "board";
  const radius = hub ? "12px" : "8px";
  const row = {
    w: "full",
    h: hub ? "48px" : "44px",
    minH: hub ? "48px" : "44px",
    px: "3",
    py: hub ? "2.5" : "2",
    gap: "3",
    rounded: radius,
    justifyContent: showDetails ? "start" : "center",
    fontSize: "13px",
    lineHeight: "16px",
    fontWeight: "500",
    color: "shell.muted",
    _hover: { bg: "shell.card", color: "shell.fg" },
  } as const;

  const favoriteCount = projects.filter((p) => p.favorite && !p.archived).length;
  const archivedCount = projects.filter((p) => p.archived).length;

  const label = (text: string) => (
    <Text display={detailDisplay} flex="1" textAlign="left" truncate>
      {text}
    </Text>
  );
  const heading = (text: string) => (
    <Text
      display={detailDisplay}
      px="2"
      py={hub ? "1.5" : "1"}
      fontSize="11px"
      lineHeight="14px"
      fontWeight="600"
      letterSpacing="0.05em"
      textTransform="uppercase"
      color="shell.subtle"
    >
      {text}
    </Text>
  );

  const navLabelByPath = (path: string, fallbackLabel: string) => {
    if (path === "board") return t("nav.board");
    if (path === "chat") return t("nav.chat");
    if (path === "calendar") return t("nav.calendar");
    if (path === "overview") return t("nav.overview");
    return fallbackLabel;
  };

  return (
    <>
      <Flex
        direction="column"
        h="full"
        bg="shell.panel"
        color="shell.fg"
        fontFamily="'Inter Variable', sans-serif"
        minH="0"
      >
        <Box
          flex="1"
          overflowY="auto"
          minH="0"
          css={{
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
          }}
        >
          <HStack
            h="64px"
            px={showDetails ? "5" : "3"}
            gap="3"
            borderBottomWidth="1px"
            borderColor="shell.border"
            flexShrink="0"
          >
            <Tooltip label="Về danh mục dự án">
              <Box asChild flexShrink="0">
                <Link
                  to="/projects"
                  onClick={() => {
                    setCatalogFilter("all");
                    onNavigate?.();
                  }}
                  aria-label="TeamHub, về danh mục dự án"
                >
                  <Flex
                    fontSize="14px"
                    fontWeight="700"
                    letterSpacing="-0.025em"
                    lineHeight="20px"
                    shadow="sm"
                  >
                    <Box
                      bg="shell.amber"
                      color="shell.canvas"
                      px="2"
                      py="0.5"
                      roundedLeft="md"
                    >
                      {detailDisplay ? "T" : "Team"}
                    </Box>
                    <Box
                      bg="shell.canvas"
                      px="2"
                      py="0.5"
                      borderWidth="1px"
                      borderLeftWidth="0"
                      borderColor="shell.border"
                      roundedRight="md"
                    >
                      {detailDisplay ? "H" : "Hub"}
                    </Box>
                  </Flex>
                </Link>
              </Box>
            </Tooltip>
          </HStack>

          <Box
            p={hub ? "4" : "3"}
            borderBottomWidth={hub ? "1px" : "0"}
            borderColor="shell.border"
          >
            <Menu.Root
              onSelect={({ value }) => {
                if (value === "all-projects") {
                  setCatalogFilter("all");
                  navigate("/projects");
                } else {
                  navigate(
                    `/projects/${value}/${section}${section === "board" ? search : ""}`,
                  );
                }
                onNavigate?.();
              }}
            >
              <Menu.Trigger asChild>
                <Button
                  aria-label="Chọn dự án"
                  w="full"
                  h="48px"
                  minH="48px"
                  p={hub ? "2.5" : "2"}
                  bg="shell.card"
                  color="shell.fg"
                  borderWidth="1px"
                  borderColor="shell.border"
                  rounded={radius}
                  gap="2"
                  justifyContent="space-between"
                  _hover={{ borderColor: "shell.amberBorder" }}
                >
                  <Flex
                    w={hub ? "32px" : "28px"}
                    h={hub ? "32px" : "28px"}
                    rounded="lg"
                    bg={hub ? "shell.amber" : "shell.amberBg"}
                    bgImage={
                      hub
                        ? "linear-gradient(to bottom right, #f59e0b, #d97706)"
                        : undefined
                    }
                    color={hub ? "shell.canvas" : "shell.amber"}
                    align="center"
                    justify="center"
                    fontSize="12px"
                    fontWeight="700"
                    flexShrink="0"
                  >
                    {hub ? "KT" : project.code}
                  </Flex>
                  <Stack
                    display={detailDisplay}
                    gap="0"
                    minW="0"
                    flex="1"
                    textAlign="left"
                  >
                    <Text
                      fontSize={hub ? "12px" : "13px"}
                      fontWeight="600"
                      lineHeight="16px"
                      truncate
                    >
                      {hub ? workspace.name : project.name}
                    </Text>
                    <Text fontSize="11px" lineHeight="14px" color="shell.muted">
                      {hub
                        ? "Không gian tổ chức"
                        : `${project.memberCount} thành viên`}
                    </Text>
                  </Stack>
                  <Box display={detailDisplay} color="shell.muted">
                    <ShellIcon
                      name={hub ? "swap_vert" : "unfold_more"}
                      size={18}
                    />
                  </Box>
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content
                    minW="240px"
                    bg="shell.card"
                    color="shell.fg"
                    borderColor="shell.border"
                    fontFamily="'Inter Variable', sans-serif"
                  >
                    <Menu.Item value="all-projects">
                      <ShellIcon name="folder_managed" size={16} />
                      Tất cả dự án
                    </Menu.Item>
                    <Menu.Separator />
                    {projects.map((item) => (
                      <Menu.Item key={item.id} value={item.id}>
                        {item.name}
                        {item.id === projectId && (
                          <Menu.ItemText textAlign="right" color="accent.fg">
                            Đang chọn
                          </Menu.ItemText>
                        )}
                      </Menu.Item>
                    ))}
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Box>

          <Box px="3" pt={hub ? "3" : "0"}>
            {heading(hub ? "Tầng Quản Trị Hệ Thống" : "Điều hướng chính")}
            <Stack
              as="nav"
              aria-label="Điều hướng chính"
              gap="1"
              mt={hub ? "1" : "0"}
            >
              {(hub
                ? [{ path: "projects", label: "Tất cả dự án", to: "/projects" }]
                : navigation.map((item) => ({
                    ...item,
                    to: `/projects/${project.id}/${item.path}`,
                  }))
              ).map((item, index) => (
                <Tooltip key={item.path} label={item.label}>
                  <Button
                    asChild
                    variant="ghost"
                    {...row}
                    minH={hub ? "50px" : "44px"}
                    _focusVisible={{
                      bg: "shell.card",
                      color: "shell.fg",
                      outline: "2px solid",
                      outlineColor: "shell.amberText",
                      outlineOffset: "3px",
                    }}
                    css={{
                      "&[aria-current=page]": {
                        bg: hub && catalogFilter !== "all" ? "transparent" : activeBg,
                        color: hub && catalogFilter !== "all" ? "shell.muted" : activeColor,
                        borderWidth: "1px",
                        borderColor:
                          hub && catalogFilter !== "all"
                            ? "transparent"
                            : "shell.amberBorder",
                        fontWeight: "600",
                        boxShadow: "0 1px 2px #0000000d",
                      },
                    }}
                    borderWidth="1px"
                    borderColor="transparent"
                  >
                    <NavLink
                      to={item.to}
                      end
                      onClick={() => {
                        if (hub) setCatalogFilter("all");
                        onNavigate?.();
                      }}
                      aria-label={item.label}
                    >
                      <ShellIcon
                        name={hub ? "folder_managed" : projectIcons[index]}
                        size={20}
                      />
                      {label(
                        hub ? t("app.projects") : navLabelByPath(item.path, item.label),
                      )}
                      {(hub || index === 0) && (
                        <Box
                          display={detailDisplay}
                          fontSize="11px"
                          fontWeight="700"
                          px="1.5"
                          py="0.5"
                          lineHeight="14px"
                          rounded="full"
                          bg={
                            hub
                              ? "shell.amber"
                              : section === "board"
                                ? "#0b0f1733"
                                : "shell.card"
                          }
                          color={
                            hub || section === "board"
                              ? "shell.canvas"
                              : "shell.muted"
                          }
                        >
                          {hub
                            ? String(projects.length).padStart(2, "0")
                            : String(
                                project
                                  ? Math.max(0, project.totalTasks - project.completedTasks)
                                  : 0,
                              )}
                        </Box>
                      )}
                      {!hub && item.path === "chat" && (
                        <Box
                          display={detailDisplay}
                          w="2"
                          h="2"
                          rounded="full"
                          bg={chat ? "shell.canvas" : "shell.amber"}
                        />
                      )}
                    </NavLink>
                  </Button>
                </Tooltip>
              ))}

              {hub && (
                <>
                  <Button
                    aria-label="Dự án yêu thích"
                    variant="ghost"
                    {...row}
                    bg={catalogFilter === "favorites" ? "shell.amberBg" : "transparent"}
                    color={catalogFilter === "favorites" ? "shell.amberText" : "shell.muted"}
                    onClick={() => {
                      setCatalogFilter(catalogFilter === "favorites" ? "all" : "favorites");
                      navigate("/projects");
                      onNavigate?.();
                    }}
                  >
                    <ShellIcon name="star" />
                    {label("Dự án yêu thích")}
                    <Text display={detailDisplay} fontSize="12px" color="shell.subtle">
                      {favoriteCount}
                    </Text>
                  </Button>
                  <Button
                    aria-label="Kho lưu trữ (Archived)"
                    variant="ghost"
                    {...row}
                    bg={catalogFilter === "archived" ? "shell.amberBg" : "transparent"}
                    color={catalogFilter === "archived" ? "shell.amberText" : "shell.muted"}
                    onClick={() => {
                      setCatalogFilter(catalogFilter === "archived" ? "all" : "archived");
                      navigate("/projects");
                      onNavigate?.();
                    }}
                  >
                    <ShellIcon name="archive" />
                    {label("Kho lưu trữ (Archived)")}
                    <Text display={detailDisplay} fontSize="12px" color="shell.subtle">
                      {archivedCount}
                    </Text>
                  </Button>
                  <Button
                    aria-label="Thành viên tổ chức"
                    variant="ghost"
                    {...row}
                    onClick={() => setMembersOpen(true)}
                  >
                    <ShellIcon name="group" />
                    {label("Thành viên tổ chức")}
                    <Text display={detailDisplay} fontSize="12px" color="shell.subtle">
                      {workspace.memberCount}
                    </Text>
                  </Button>
                  <Button
                    aria-label="Cài đặt Workspace"
                    variant="ghost"
                    {...row}
                    onClick={() => setWorkspaceSettingsOpen(true)}
                  >
                    <ShellIcon name="tune" />
                    {label("Cài đặt Workspace")}
                  </Button>
                </>
              )}
            </Stack>
          </Box>

          {hub && (
            <Stack
              display={detailDisplay}
              mx="4"
              mt="6"
              p="3.5"
              rounded="xl"
              bg="shell.card"
              borderWidth="1px"
              borderColor="shell.border"
              gap="2"
            >
              <HStack gap="2" color="shell.amber">
                <ShellIcon name="info" size={16} />
                <Text fontSize="12px" fontWeight="600">
                  Cấu trúc độc lập
                </Text>
              </HStack>
              <Text fontSize="12px" lineHeight="19.5px" color="shell.muted">
                Chọn một dự án để mở Bảng Kanban, Chat realtime, Lịch họp và Báo cáo tiến độ.
              </Text>
            </Stack>
          )}
        </Box>

        <Stack
          p={hub ? "4" : "3"}
          gap="3"
          borderTopWidth="1px"
          borderColor="shell.border"
          flexShrink="0"
        >
          <Button
            variant="outline"
            w="full"
            h="auto"
            minH={!hub ? "42px" : undefined}
            py="2"
            px="3"
            gap="2"
            rounded={radius}
            bg="shell.card"
            color="shell.fg"
            borderColor="shell.border"
            fontSize={hub ? "12px" : "13px"}
            fontWeight="600"
            aria-label={hub ? "Mời thành viên tổ chức" : "Mời thành viên"}
            onClick={() => setMembersOpen(true)}
          >
            <Box color="shell.amber" display="flex">
              <ShellIcon name="person_add" size={16} />
            </Box>
            <Text display={detailDisplay}>
              {hub ? "Mời thành viên tổ chức" : "Mời thành viên"}
            </Text>
          </Button>
          <Flex
            direction={showDetails ? "row" : "column"}
            gap={showDetails ? "0" : "2"}
            justify="space-between"
            align="center"
            pt="1"
            minH={!hub && showDetails ? "40px" : undefined}
            color="shell.muted"
          >
            {hub ? (
              <HStack gap="2.5" minW="0">
                <Flex
                  boxSize="8"
                  rounded="full"
                  bg="shell.amberBg"
                  color="shell.amber"
                  align="center"
                  justify="center"
                  fontSize="11px"
                  fontWeight="700"
                  flexShrink="0"
                >
                  {user?.initials ?? "HL"}
                </Flex>
                <Stack display={detailDisplay} gap="0" minW="0">
                  <Text fontSize="12px" fontWeight="600" color="shell.fg" truncate>
                    {user?.full_name ?? "Hoàng Long"}
                  </Text>
                  <Text fontSize="10px" textTransform="capitalize">
                    {user?.system_role ?? "Admin"}
                  </Text>
                </Stack>
              </HStack>
            ) : (
              <Button
                aria-label="Cài đặt không gian"
                variant="ghost"
                {...row}
                w="auto"
                minH="0"
                p="0"
                gap="2"
                onClick={() => setMembersOpen(true)}
              >
                <ShellIcon name="settings" size={18} />
                <Text display={detailDisplay}>Cài đặt không gian</Text>
              </Button>
            )}
            <Menu.Root>
              <Menu.Trigger asChild>
                <Button
                  variant="ghost"
                  aria-label={hub ? "Cài đặt tài khoản" : "Trợ giúp"}
                  minW="0"
                  h="7"
                  p="1"
                  color="shell.muted"
                >
                  <ShellIcon name={hub ? "settings" : "help"} size={18} />
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content>
                    <Menu.Item value="projects" asChild>
                      <Link to="/projects" onClick={onNavigate}>
                        Về danh mục dự án
                      </Link>
                    </Menu.Item>
                    {import.meta.env.DEV && (
                      <Menu.Item value="design" asChild>
                        <Link to="/dev/design-system" onClick={onNavigate}>
                          Design system
                        </Link>
                      </Menu.Item>
                    )}
                    <Menu.Separator />
                    <Menu.Item
                      value="logout"
                      color="shell.unread"
                      onClick={() => {
                        void logout().then(() => navigate("/login", { replace: true }));
                      }}
                    >
                      {t("app.logout")}
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          </Flex>
        </Stack>
      </Flex>

      <MembersDialog
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        projectId={project?.id}
      />

      <Dialog.Root
        open={workspaceSettingsOpen}
        onOpenChange={({ open }) => setWorkspaceSettingsOpen(open)}
        placement="center"
      >
        <Portal>
          <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
          <Dialog.Positioner p="4">
            <Dialog.Content
              bg="shell.panel"
              color="shell.fg"
              borderWidth="1px"
              borderColor="shell.border"
              rounded="16px"
              maxW="440px"
              p="5"
            >
              <Dialog.Header p="0" mb="3">
                <Dialog.Title fontSize="16px" fontWeight="700">
                  Cài đặt Workspace
                </Dialog.Title>
              </Dialog.Header>
              <Stack gap="2.5" fontSize="13px">
                <Text>
                  <Box as="strong">Tên Workspace:</Box> {workspace.name}
                </Text>
                <Text>
                  <Box as="strong">Mã tổ chức:</Box> {workspace.id}
                </Text>
                <Text>
                  <Box as="strong">Tổng thành viên:</Box> {workspace.memberCount}
                </Text>
                <Text>
                  <Box as="strong">Tổng số dự án:</Box> {projects.length}
                </Text>
              </Stack>
              <Dialog.Footer px="0" pb="0" pt="4">
                <Button bg="shell.amber" color="shell.canvas" onClick={() => setWorkspaceSettingsOpen(false)}>
                  Đóng
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
                <CloseButton aria-label="Đóng" />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  );
}
