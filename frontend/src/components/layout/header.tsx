// Global header with Ctrl+K search, contextual create action, live notifications, VI/EN switcher, and user menu.
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  Menu,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { NotificationsPopover } from "./notifications-popover";
import { ProfileDialog } from "./profile-dialog";
import { ShellIcon } from "./shell-primitives";

export function Header({
  onOpen,
  triggerRef,
}: {
  onOpen: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const { projects } = useWorkspace();
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const { projectId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const hub = !projectId;
  const radius = hub || pathname.endsWith("/chat") ? "12px" : "8px";
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const results = projects.filter((project) =>
    project.name
      .toLocaleLowerCase("vi")
      .includes(query.toLocaleLowerCase("vi")),
  );

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  function handleQuickCreate() {
    if (pathname.endsWith("/board")) {
      window.dispatchEvent(new Event("teamhub:create-task"));
    } else if (pathname.endsWith("/calendar")) {
      window.dispatchEvent(new Event("teamhub:create-meeting"));
    } else if (pathname.endsWith("/chat")) {
      window.dispatchEvent(new Event("teamhub:create-channel"));
    } else if (projectId) {
      navigate(`/projects/${projectId}/board`);
      window.setTimeout(() => {
        window.dispatchEvent(new Event("teamhub:create-task"));
      }, 60);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const displayName = user?.full_name ?? "Hoàng Long";
  const initials = user?.initials ?? "HL";

  return (
    <>
      <Flex
        as="header"
        h="64px"
        position="sticky"
        top="0"
        zIndex="sticky"
        bg="shell.header"
        color="shell.fg"
        backdropFilter="blur(24px)"
        borderBottomWidth="1px"
        borderColor="shell.border"
        px={{ base: "3", md: "8" }}
        align="center"
        justify="space-between"
        gap={{ base: "2", md: "4" }}
        fontFamily="'Inter Variable', sans-serif"
      >
        <HStack flex="1" minW="0" gap={{ base: "2", md: "4" }}>
          <IconButton
            ref={triggerRef}
            aria-label="Mở điều hướng"
            onClick={onOpen}
            variant="ghost"
            color="shell.muted"
            display={{ base: "inline-flex", md: "none" }}
            flexShrink="0"
          >
            <ShellIcon name="menu" />
          </IconButton>
          <Box
            position="relative"
            flex="1"
            maxW={hub ? "512px" : "576px"}
            minW="0"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setSearchOpen(false);
            }}
          >
            <Box
              position="absolute"
              left="3"
              top="50%"
              transform="translateY(-50%)"
              color="shell.muted"
              pointerEvents="none"
              zIndex="1"
              display="flex"
            >
              <ShellIcon name="search" size={18} />
            </Box>
            <Input
              ref={inputRef}
              aria-label="Tìm kiếm"
              autoComplete="off"
              placeholder={
                hub
                  ? "Tìm kiếm dự án, công việc, thành viên..."
                  : pathname.endsWith("/calendar")
                    ? "Tìm kiếm công việc, cuộc họp, hạn chót..."
                    : "Tìm kiếm công việc, tin nhắn, tài liệu..."
              }
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
              }}
              h={hub ? "34px" : "36px"}
              ps="10"
              pe={{ base: "3", md: "12" }}
              bg="shell.card"
              color="shell.fg"
              borderColor="shell.border"
              rounded={radius}
              fontSize={hub ? "12px" : "13px"}
              _placeholder={{ color: "shell.subtle" }}
            />
            <Box
              as="kbd"
              display={{ base: "none", md: "block" }}
              position="absolute"
              right="3"
              top="50%"
              transform="translateY(-50%)"
              px="1.5"
              py="0.5"
              fontSize="10px"
              lineHeight="14px"
              fontFamily="mono"
              color="shell.muted"
              bg="shell.panel"
              borderWidth="1px"
              borderColor="shell.border"
              rounded="4px"
            >
              ⌘K
            </Box>
            {searchOpen && query.trim() && (
              <Stack
                position="absolute"
                top="calc(100% + 8px)"
                left="0"
                right="0"
                p="2"
                bg="shell.panel"
                borderWidth="1px"
                borderColor="shell.border"
                rounded="lg"
                shadow="lg"
                gap="1"
                aria-label="Kết quả tìm kiếm"
              >
                {results.length ? (
                  results.map((project) => (
                    <Button
                      asChild
                      key={project.id}
                      variant="ghost"
                      color="shell.fg"
                      justifyContent="start"
                      fontSize="12px"
                    >
                      <Link
                        to={`/projects/${project.id}/board`}
                        onClick={() => {
                          setSearchOpen(false);
                          setQuery("");
                        }}
                      >
                        {project.name}
                      </Link>
                    </Button>
                  ))
                ) : (
                  <Text p="2" fontSize="12px" color="shell.muted">
                    Không tìm thấy dự án
                  </Text>
                )}
              </Stack>
            )}
          </Box>
        </HStack>

        <HStack gap={{ base: "1", md: "2.5" }} flexShrink="0">
          {!hub && (
            <>
              <Button
                bg="shell.amber"
                color="shell.canvas"
                _hover={{ bg: "shell.amberHover" }}
                rounded={radius}
                px={{ base: "2", md: "3" }}
                gap="1"
                h="36px"
                fontSize="13px"
                fontWeight="700"
                aria-label="Tạo mới"
                onClick={handleQuickCreate}
              >
                <ShellIcon name="add" size={16} />
                <Text display={{ base: "none", md: "block" }}>Tạo mới</Text>
              </Button>
              <Box
                display={{ base: "none", md: "block" }}
                h="6"
                w="1px"
                bg="shell.border"
                mx="0.5"
              />
            </>
          )}

          <Button
            aria-label="Chuyển ngôn ngữ"
            size="xs"
            variant="outline"
            bg="shell.card"
            borderColor="shell.border"
            color="shell.amberText"
            rounded="8px"
            h="32px"
            px="2.5"
            fontFamily="mono"
            fontSize="11px"
            fontWeight="700"
            onClick={() => setLang(lang === "vi" ? "en" : "vi")}
          >
            {lang.toUpperCase()}
          </Button>

          <NotificationsPopover radius={radius} />

          <Menu.Root>
            <Menu.Trigger asChild>
              <Button
                aria-label={`Tài khoản ${displayName}`}
                variant="ghost"
                h="40px"
                minW="0"
                px="1.5"
                gap="2"
                rounded="full"
              >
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
                <Box display={{ base: "none", md: "flex" }} color="shell.muted">
                  <ShellIcon name="expand_more" size={14} />
                </Box>
              </Button>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content
                  minW="220px"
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
                  <Menu.Item
                    value="lang"
                    onClick={() => setLang(lang === "vi" ? "en" : "vi")}
                  >
                    <ShellIcon name="translate" size={16} />
                    {t("app.language")}: {lang === "vi" ? "English" : "Tiếng Việt"}
                  </Menu.Item>
                  <Menu.Separator />
                  <Menu.Item value="logout" color="shell.unread" onClick={() => void handleLogout()}>
                    <ShellIcon name="logout" size={16} />
                    {t("app.logout")}
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        </HStack>
      </Flex>
      <ProfileDialog open={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
