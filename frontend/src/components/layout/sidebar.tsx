// Stitch navigation shared by desktop sidebar, tablet rail and mobile drawer with user notifications & account controls.
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  Menu,
  Portal,
  Stack,
  Switch,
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
import {
  modalBackdropProps,
  modalBodyProps,
  modalCloseButtonProps,
  modalContentProps,
  modalFooterProps,
  modalHeaderProps,
  modalPrimaryButtonProps,
} from "@/components/ui/app-modal";
import { Tooltip } from "@/components/ui/tooltip";
import { NotificationsPopover } from "./notifications-popover";
import { ProfileDialog } from "./profile-dialog";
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
  const { lang, setLang, t } = useI18n();
  const { projectId } = useParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [membersOpen, setMembersOpen] = useState(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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
  const displayName = user?.full_name ?? "Hoàng Long";
  const initials = user?.initials ?? "HL";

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
    transition: "background-color 140ms ease, color 140ms ease, border-color 140ms ease",
    _hover: { bg: "#1c2638", color: "shell.fg" },
    _active: { bg: "#222f45", color: "shell.fg" },
    _focusVisible: {
      bg: "#1c2638",
      color: "shell.fg",
      outline: "2px solid",
      outlineColor: "shell.amber",
      outlineOffset: "2px",
    },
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

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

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
            justify={showDetails ? "flex-start" : "center"}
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

          {/* Project switcher appears only after a specific project has been selected */}
          {!hub && project && (
            <Box p="3">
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
                    p="2"
                    bg="shell.card"
                    color="shell.fg"
                    borderWidth="1px"
                    borderColor="shell.border"
                    rounded={radius}
                    gap="2"
                    justifyContent={showDetails ? "space-between" : "center"}
                    _hover={{ bg: "#1c2638", borderColor: "shell.amberBorder" }}
                    _expanded={{
                      bg: "#1c2638",
                      color: "shell.fg",
                      borderColor: "shell.amberBorder",
                    }}
                    _focusVisible={{
                      bg: "#1c2638",
                      outline: "2px solid",
                      outlineColor: "shell.amber",
                      outlineOffset: "2px",
                    }}
                  >
                    <Flex
                      w="28px"
                      h="28px"
                      rounded="lg"
                      bg="shell.amberBg"
                      color="shell.amber"
                      align="center"
                      justify="center"
                      fontSize="12px"
                      fontWeight="700"
                      flexShrink="0"
                    >
                      {project.code}
                    </Flex>
                    <Stack
                      display={detailDisplay}
                      gap="0"
                      minW="0"
                      flex="1"
                      textAlign="left"
                    >
                      <Text
                        fontSize="13px"
                        fontWeight="600"
                        lineHeight="16px"
                        truncate
                      >
                        {project.name}
                      </Text>
                      <Text fontSize="11px" lineHeight="14px" color="shell.muted">
                        {project.memberCount} thành viên
                      </Text>
                    </Stack>
                    <Box display={detailDisplay} color="shell.muted">
                      <ShellIcon name="unfold_more" size={18} />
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
          )}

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
              ).map((item, index) => {
                const displayLabel = hub
                  ? t("app.projects")
                  : navLabelByPath(item.path, item.label);
                return (
                <Tooltip
                  key={item.path}
                  label={displayLabel}
                  disabled={showDetails}
                >
                  <Button
                    asChild
                    variant="ghost"
                    {...row}
                    minH={hub ? "50px" : "44px"}
                    _focusVisible={{
                      bg: "#1c2638",
                      color: "shell.fg",
                      outline: "2px solid",
                      outlineColor: "shell.amber",
                      outlineOffset: "2px",
                    }}
                    css={{
                      "&:hover": {
                        background: "#1c2638",
                        color: "var(--chakra-colors-shell-fg)",
                        borderColor: "var(--chakra-colors-shell-border)",
                      },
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
                      "&[aria-current=page]:hover": {
                        bg:
                          hub && catalogFilter !== "all"
                            ? "#1c2638"
                            : hub
                              ? "#f59e0b38"
                              : "shell.amberHover",
                        color:
                          hub && catalogFilter !== "all"
                            ? "shell.fg"
                            : activeColor,
                        borderColor:
                          hub && catalogFilter !== "all"
                            ? "shell.border"
                            : "shell.amber",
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
                      {label(displayLabel)}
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
                );
              })}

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

        {/* Project / workspace action buttons group (no help '?' button) */}
        <Stack
          p={hub ? "4" : "3"}
          gap="2"
          borderTopWidth="1px"
          borderColor="shell.border"
          flexShrink="0"
        >
          <Button
            variant="outline"
            w="full"
            h="auto"
            minH={!hub ? "40px" : "38px"}
            py="2"
            px="3"
            gap="2"
            rounded={radius}
            bg="shell.card"
            color="shell.fg"
            borderColor="shell.border"
            fontSize={hub ? "12px" : "13px"}
            fontWeight="600"
            justifyContent="center"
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
          {!hub && (
            <Button
              aria-label="Cài đặt không gian"
              variant="ghost"
              {...row}
              h="38px"
              minH="38px"
              onClick={() => setMembersOpen(true)}
            >
              <ShellIcon name="settings" size={18} />
              {label("Cài đặt không gian")}
            </Button>
          )}
        </Stack>

        {/* User settings group: notifications bell and account menu with VI/EN language switch */}
        <Flex
          direction={showDetails ? "row" : "column"}
          align="center"
          justify={showDetails ? "space-between" : "center"}
          gap="2"
          px={hub ? "4" : "3"}
          py="3"
          borderTopWidth="1px"
          borderColor="shell.border"
          flexShrink="0"
          aria-label="Cài đặt người dùng"
        >
          <NotificationsPopover radius={radius} />

          <Menu.Root positioning={{ placement: "top-start" }}>
            <Menu.Trigger asChild>
              <Button
                aria-label={`Tài khoản ${displayName}`}
                variant="ghost"
                flex={showDetails ? "1" : undefined}
                minW="0"
                h="40px"
                px={showDetails ? "2" : "1"}
                gap="2.5"
                rounded={showDetails ? radius : "full"}
                justifyContent={showDetails ? "space-between" : "center"}
                color="shell.fg"
                borderWidth="1px"
                borderColor="transparent"
                _hover={{ bg: "#1c2638", color: "shell.fg" }}
                _active={{ bg: "#222f45", color: "shell.fg" }}
                _expanded={{
                  bg: "#1c2638",
                  color: "shell.fg",
                  borderColor: "shell.amberBorder",
                }}
                _focusVisible={{
                  bg: "#1c2638",
                  color: "shell.fg",
                  outline: "2px solid",
                  outlineColor: "shell.amber",
                  outlineOffset: "2px",
                }}
              >
                <HStack gap="2.5" minW="0">
                  <Flex
                    position="relative"
                    boxSize="8"
                    rounded="full"
                    bg="shell.amberBg"
                    color="shell.amber"
                    align="center"
                    justify="center"
                    fontSize="12px"
                    fontWeight="700"
                    flexShrink="0"
                  >
                    {initials}
                    <Box
                      position="absolute"
                      bottom="0"
                      right="0"
                      boxSize="2.5"
                      bg="shell.online"
                      rounded="full"
                      borderWidth="2px"
                      borderColor="shell.panel"
                    />
                  </Flex>
                  <Stack
                    display={detailDisplay}
                    gap="0"
                    minW="0"
                    textAlign="left"
                  >
                    <Text fontSize="12px" fontWeight="600" color="shell.fg" truncate>
                      {displayName}
                    </Text>
                    <Text
                      fontSize="10px"
                      color="shell.muted"
                      textTransform="capitalize"
                      truncate
                    >
                      {user?.system_role ?? "member"}
                    </Text>
                  </Stack>
                </HStack>
                <Box display={detailDisplay} color="shell.muted" flexShrink="0">
                  <ShellIcon name="expand_more" size={16} />
                </Box>
              </Button>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content
                  minW="240px"
                  bg="shell.panel"
                  color="shell.fg"
                  borderColor="shell.border"
                  fontFamily="'Inter Variable', sans-serif"
                >
                  <Box px="3" py="2" borderBottomWidth="1px" borderColor="shell.border">
                    <Text fontSize="13px" fontWeight="700" truncate>
                      {displayName}
                    </Text>
                    <Text fontSize="11px" color="shell.muted" truncate>
                      {user?.email}
                    </Text>
                    <Badge mt="1" bg="shell.amberBg" color="shell.amber" fontSize="9px">
                      {user?.system_role ?? "member"}
                    </Badge>
                  </Box>
                  <Menu.Item value="profile" onClick={() => setProfileOpen(true)}>
                    <ShellIcon name="person" size={16} />
                    {t("app.profile")}
                  </Menu.Item>
                  <Flex
                    align="center"
                    justify="space-between"
                    gap="3"
                    px="2.5"
                    py="2"
                    fontSize="13px"
                  >
                    <HStack gap="2" color="shell.fg">
                      <ShellIcon name="translate" size={16} />
                      <Text>{t("app.language")}</Text>
                    </HStack>
                    <HStack gap="1.5">
                      <Text
                        fontSize="11px"
                        fontFamily="mono"
                        fontWeight={lang === "vi" ? "700" : "500"}
                        color={lang === "vi" ? "shell.amber" : "shell.muted"}
                      >
                        VI
                      </Text>
                      <Switch.Root
                        size="sm"
                        checked={lang === "en"}
                        onCheckedChange={({ checked }) =>
                          setLang(checked ? "en" : "vi")
                        }
                        colorPalette="orange"
                      >
                        <Switch.HiddenInput
                          role="switch"
                          aria-label="Chuyển ngôn ngữ Anh-Việt"
                        />
                        <Switch.Control _checked={{ bg: "shell.amber" }}>
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch.Root>
                      <Text
                        fontSize="11px"
                        fontFamily="mono"
                        fontWeight={lang === "en" ? "700" : "500"}
                        color={lang === "en" ? "shell.amber" : "shell.muted"}
                      >
                        EN
                      </Text>
                    </HStack>
                  </Flex>
                  {import.meta.env.DEV && (
                    <Menu.Item value="design" asChild>
                      <Link to="/dev/design-system" onClick={onNavigate}>
                        <ShellIcon name="palette" size={16} />
                        Design system
                      </Link>
                    </Menu.Item>
                  )}
                  <Menu.Separator />
                  <Menu.Item
                    value="logout"
                    color="shell.unread"
                    onClick={() => void handleLogout()}
                  >
                    <ShellIcon name="logout" size={16} />
                    {t("app.logout")}
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </Flex>
      </Flex>

      <ProfileDialog open={profileOpen} onClose={() => setProfileOpen(false)} />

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
          <Dialog.Backdrop {...modalBackdropProps} />
          <Dialog.Positioner p="4">
            <Dialog.Content {...modalContentProps} maxW="440px">
              <Dialog.Header {...modalHeaderProps}>
                <Dialog.Title fontSize="16px" fontWeight="700" pe="8">
                  Cài đặt Workspace
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body {...modalBodyProps}>
                <Stack gap="2.5" fontSize="13px">
                  <Text>
                    <Box as="strong" color="shell.muted">
                      Tên Workspace:
                    </Box>{" "}
                    {workspace.name}
                  </Text>
                  <Text>
                    <Box as="strong" color="shell.muted">
                      Mã tổ chức:
                    </Box>{" "}
                    {workspace.id}
                  </Text>
                  <Text>
                    <Box as="strong" color="shell.muted">
                      Tổng thành viên:
                    </Box>{" "}
                    {workspace.memberCount}
                  </Text>
                  <Text>
                    <Box as="strong" color="shell.muted">
                      Tổng số dự án:
                    </Box>{" "}
                    {projects.length}
                  </Text>
                </Stack>
              </Dialog.Body>
              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button
                  {...modalPrimaryButtonProps}
                  onClick={() => setWorkspaceSettingsOpen(false)}
                >
                  Đóng
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
                <CloseButton {...modalCloseButtonProps} aria-label="Đóng" />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  );
}
