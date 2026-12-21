// Responsive full-height application frame without global top header; drawer focus returns to its mobile trigger.
import {
  Box,
  CloseButton,
  Drawer,
  IconButton,
  Portal,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useRef, useState } from "react";
import { Outlet, useLocation, useParams } from "react-router-dom";
import { Sidebar } from "./sidebar";
import { Breadcrumb } from "./breadcrumb";
import { ShellIcon } from "./shell-primitives";

export function AppShell() {
  const { projectId } = useParams();
  const { pathname } = useLocation();
  const catalog = pathname === "/projects";
  const canvas = ["/board", "/chat", "/calendar"].some((path) =>
    pathname.endsWith(path),
  );
  const shellVariables = !projectId
    ? {
        "--chakra-colors-shell-panel": "#111724",
        "--chakra-colors-shell-card": "#151c2c",
        "--chakra-colors-shell-border": "#272e3d",
      }
    : pathname.endsWith("/chat")
      ? {
          "--chakra-colors-shell-panel": "#0f1623",
          "--chakra-colors-shell-border": "#1f293db3",
        }
      : {};
  const autoExpanded = useBreakpointValue({ base: false, lg: true }) ?? false;
  const [sidebarExpanded, setSidebarExpanded] = useState<boolean>();
  const expanded = sidebarExpanded ?? autoExpanded;
  const sidebarWidth = expanded ? "288px" : "72px";
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <Box bg="shell.canvas" minH="100dvh" css={shellVariables}>
      <Box
        asChild
        position="fixed"
        top="2"
        left="2"
        zIndex="tooltip"
        bg="accent.solid"
        color="accent.contrast"
        p="3"
        rounded="md"
        transform="translateY(-160%)"
        _focus={{ transform: "translateY(0)" }}
      >
        <a href="#main-content">Đến nội dung chính</a>
      </Box>

      {/* Compact mobile-only drawer trigger so screens keep full height with no header bar */}
      <IconButton
        ref={triggerRef}
        aria-label="Mở điều hướng"
        onClick={() => setOpen(true)}
        display={{ base: "inline-flex", md: "none" }}
        position="fixed"
        top="3"
        left="3"
        zIndex="sticky"
        size="sm"
        bg="shell.panel"
        color="shell.fg"
        borderWidth="1px"
        borderColor="shell.border"
        rounded="lg"
        shadow="md"
        _hover={{ bg: "shell.card", borderColor: "shell.amberBorder" }}
      >
        <ShellIcon name="menu" size={20} />
      </IconButton>

      <Box
        as="aside"
        aria-label="Thanh bên"
        id="workspace-sidebar"
        position="fixed"
        insetBlock="0"
        left="0"
        w={{ md: sidebarWidth }}
        transition="width 280ms cubic-bezier(0.22, 1, 0.36, 1)"
        _motionReduce={{ transition: "none" }}
        overflow="hidden"
        display={{ base: "none", md: "block" }}
        borderRightWidth="1px"
        borderColor="shell.border"
      >
        <Sidebar expanded={expanded} />
      </Box>

      <Box
        ml={{ base: "0", md: sidebarWidth }}
        minW="0"
        transition="margin-left 280ms cubic-bezier(0.22, 1, 0.36, 1)"
        _motionReduce={{ transition: "none" }}
      >
        <Box
          as="main"
          id="main-content"
          tabIndex={-1}
          minH="100dvh"
          px={catalog || canvas ? "0" : { base: "4", md: "6", lg: "8" }}
          py={catalog || canvas ? "0" : "6"}
        >
          {!catalog && !canvas && (
            <Box mb="3">
              <Breadcrumb />
            </Box>
          )}
          <Outlet />
        </Box>
      </Box>

      <IconButton
        aria-label={expanded ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
        aria-expanded={expanded}
        aria-controls="workspace-sidebar"
        onClick={() => setSidebarExpanded(!expanded)}
        display={{ base: "none", md: "inline-flex" }}
        position="fixed"
        left={`calc(${sidebarWidth} - 16px)`}
        transition="left 280ms cubic-bezier(0.22, 1, 0.36, 1)"
        _motionReduce={{ transition: "none" }}
        top="50%"
        transform="translateY(-50%)"
        zIndex="sticky"
        boxSize="32px"
        minW="32px"
        p="0"
        rounded="full"
        borderWidth="1px"
        borderColor="shell.border"
        bg="shell.card"
        color="shell.muted"
        shadow="0 2px 8px #0006"
        _hover={{
          bg: "shell.panel",
          color: "shell.amber",
          borderColor: "shell.amberBorder",
        }}
        _expanded={{ bg: "shell.card", color: "shell.muted" }}
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "shell.amber",
          outlineOffset: "3px",
        }}
      >
        <ShellIcon
          name={expanded ? "chevron_left" : "chevron_right"}
          size={20}
        />
      </IconButton>

      <Drawer.Root
        open={open}
        onOpenChange={(event) => setOpen(event.open)}
        placement="start"
        finalFocusEl={() => triggerRef.current}
      >
        <Portal>
          <Drawer.Backdrop />
          <Drawer.Positioner>
            <Drawer.Content maxW="min(288px, 90vw)" css={shellVariables}>
              <Drawer.Title srOnly>Điều hướng dự án</Drawer.Title>
              <Drawer.CloseTrigger
                asChild
                position="absolute"
                top="1"
                right="1"
              >
                <CloseButton aria-label="Đóng điều hướng" size="sm" />
              </Drawer.CloseTrigger>
              <Sidebar mobile onNavigate={() => setOpen(false)} />
            </Drawer.Content>
          </Drawer.Positioner>
        </Portal>
      </Drawer.Root>
    </Box>
  );
}
