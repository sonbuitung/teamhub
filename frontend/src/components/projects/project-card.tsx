// Faithful project card from Stitch, with semantic links and accessible menus.
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Image,
  Menu,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { Link } from "react-router-dom";
import type { ProjectSummary } from "@/app/types";
import { ShellIcon } from "@/components/layout/shell-primitives";
import {
  catalogButton,
  catalogPanel,
  catalogPrimary,
  projectAccents,
} from "./catalog-styles";

export function ProjectCard({
  project,
  onDelete,
  onSettings,
}: {
  project: ProjectSummary;
  onDelete: (project: ProjectSummary) => void;
  onSettings: (project: ProjectSummary) => void;
}) {
  const accent = projectAccents[project.accent];
  const currentRole = project.currentUserRole ?? "member";
  const canEdit = currentRole === "owner" || currentRole === "admin";
  const canDelete = currentRole === "owner";
  const roleLabel =
    currentRole === "owner"
      ? "Owner"
      : currentRole === "admin"
        ? "Admin"
        : "Member";
  const rows = [
    {
      icon: "view_kanban",
      label: "Kanban:",
      iconColor: "shell.amber",
      value:
        project.status === "done"
          ? `Hoàn thành ${project.completedTasks}/${project.totalTasks} tasks`
          : `${project.totalTasks - project.completedTasks} task còn lại (${project.completedTasks}/${project.totalTasks})`,
      color: project.status === "done" ? accent.fg : "shell.fg",
      weight: "600",
    },
    {
      icon: "chat",
      label: "Kênh chat:",
      iconColor: "#38bdf8",
      value: project.channel,
      color: "shell.muted",
      weight: "400",
    },
    {
      icon: "event",
      label: "Cột mốc deadline:",
      iconColor: "#fbbf24",
      value: project.deadline,
      color:
        project.id === "microservices"
          ? "shell.muted"
          : project.accent === "sky"
            ? "shell.amberText"
            : accent.text,
      weight: "500",
    },
  ];
  return (
    <Stack
      as="article"
      aria-label={project.name}
      {...catalogPanel}
      p="5"
      gap="0"
      justify="space-between"
      shadow="lg"
      transition="border-color 200ms, transform 200ms, box-shadow 200ms"
      _hover={{
        borderColor: "shell.amberBorder",
        transform: "translateY(-4px)",
        boxShadow: "0 20px 25px -5px #f59e0b0d",
      }}
    >
      <Stack gap="4">
        <Flex align="start" justify="space-between" gap="3">
          <HStack gap="3" minW="0">
            <Flex
              boxSize="10"
              rounded="12px"
              bg={accent.bg}
              color={accent.fg}
              borderWidth="1px"
              borderColor={accent.border}
              align="center"
              justify="center"
              fontSize="14px"
              fontWeight="700"
              flexShrink="0"
            >
              {project.code}
            </Flex>
            <Box minW="0">
              <Heading
                as="h2"
                fontFamily="'Plus Jakarta Sans Variable', sans-serif"
                fontSize="16px"
                fontWeight="700"
                lineHeight="24px"
                letterSpacing="normal"
              >
                {project.name}
              </Heading>
              <HStack gap="1.5" mt="0.5" align="center">
                <HStack
                  gap="1"
                  px="2"
                  py="0.5"
                  rounded="full"
                  borderWidth="1px"
                  borderColor={accent.border}
                  bg={accent.bg}
                  color={accent.text}
                  fontSize="10px"
                  lineHeight="15px"
                  fontWeight="600"
                >
                  {project.status === "done" ? (
                    <ShellIcon name="done_all" size={12} />
                  ) : (
                    <Box
                      boxSize="1.5"
                      rounded="full"
                      bg={accent.fg}
                      flexShrink="0"
                    />
                  )}
                  <Text>{project.statusLabel}</Text>
                </HStack>
                <Text fontSize="10px" lineHeight="15px" color="shell.muted">
                  {project.tag}
                </Text>
                <Badge
                  bg={currentRole === "owner" ? "shell.amberBg" : "shell.card"}
                  color={currentRole === "owner" ? "shell.amberText" : "shell.muted"}
                  borderWidth="1px"
                  borderColor={
                    currentRole === "owner" ? "shell.amberBorder" : "shell.border"
                  }
                  rounded="full"
                  px="1.5"
                  fontSize="9.5px"
                  fontWeight="600"
                >
                  {roleLabel}
                </Badge>
              </HStack>
            </Box>
          </HStack>
          {(canEdit || canDelete) && (
            <Menu.Root
              onSelect={({ value }) =>
                value === "delete" ? onDelete(project) : onSettings(project)
              }
            >
              <Menu.Trigger asChild>
                <Button
                  aria-label={`Tùy chọn ${project.name}`}
                  {...catalogButton}
                  variant="ghost"
                  p="1"
                  minH="36px"
                  borderWidth="0"
                  bg="transparent"
                  color="shell.muted"
                >
                  <ShellIcon name="more_horiz" size={18} />
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content
                    minW="176px"
                    bg="shell.card"
                    color="shell.fg"
                    borderColor="shell.border"
                    rounded="12px"
                    p="1.5"
                    fontSize="12px"
                  >
                    {canEdit && (
                      <Menu.Item value="settings">
                        <ShellIcon name="tune" size={14} />
                        Cài đặt dự án
                      </Menu.Item>
                    )}
                    {canEdit && canDelete && <Menu.Separator />}
                    {canDelete && (
                      <Menu.Item value="delete" color="shell.unread">
                        <ShellIcon name="delete_forever" size={14} />
                        Xóa dự án
                      </Menu.Item>
                    )}
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          )}
        </Flex>
        <Text
          fontSize="12px"
          lineHeight="19.5px"
          color="shell.muted"
          lineClamp={2}
        >
          {project.description}
        </Text>
        <Stack
          p="3"
          gap="2.5"
          bg="shell.card"
          borderWidth="1px"
          borderColor="shell.border"
          rounded="12px"
        >
          {rows.map((row) => (
            <Flex
              key={row.icon}
              justify="space-between"
              align="start"
              gap="2"
              fontSize="12px"
              lineHeight="16px"
            >
              <HStack gap="1.5" color="shell.muted" flexShrink="1">
                <Box color={row.iconColor} display="flex">
                  <ShellIcon name={row.icon} size={14} />
                </Box>
                <Text>{row.label}</Text>
              </HStack>
              <Text
                color={row.color}
                fontWeight={row.weight}
                maxW="140px"
                truncate={row.icon === "chat"}
                textAlign="right"
              >
                {row.value}
              </Text>
            </Flex>
          ))}
        </Stack>
        <Stack gap="1.5">
          <Flex justify="space-between" fontSize="12px" lineHeight="16px">
            <Text color="shell.muted">Tiến độ tổng thể</Text>
            <Text color={accent.fg} fontWeight="700">
              {project.progress}%
            </Text>
          </Flex>
          <Box
            role="progressbar"
            aria-label={`Tiến độ ${project.name}`}
            aria-valuenow={project.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            bg="shell.card"
            h="1.5"
            rounded="full"
            overflow="hidden"
          >
            <Box
              w={`${project.progress}%`}
              h="full"
              bg={accent.fg}
              bgImage={
                project.accent === "amber"
                  ? "linear-gradient(to right, #f59e0b, #ffc174)"
                  : undefined
              }
              rounded="full"
            />
          </Box>
        </Stack>
      </Stack>
      <Flex
        align="center"
        justify="space-between"
        pt="4"
        mt="4"
        borderTopWidth="1px"
        borderColor="shell.border"
        gap="1"
      >
        <HStack gap="0" ps="0">
          {project.avatars.map((avatar, index) => (
            <Image
              key={avatar}
              alt=""
              src={`/project-avatars/${avatar}.png`}
              boxSize="7"
              rounded="full"
              objectFit="cover"
              boxShadow="0 0 0 2px var(--chakra-colors-shell-panel)"
              ms={index ? "-2" : "0"}
            />
          ))}
          {project.extraMembers && (
            <Flex
              ms="-2"
              boxSize="7"
              rounded="full"
              bg="shell.card"
              color={
                project.accent === "amber" ? "shell.amberText" : "shell.muted"
              }
              align="center"
              justify="center"
              fontSize="10px"
              fontWeight="700"
              boxShadow="0 0 0 2px var(--chakra-colors-shell-panel)"
            >
              +{project.extraMembers}
            </Flex>
          )}
        </HStack>
        <HStack gap="1.5">
          {canDelete && (
            <Button
              aria-label={`Xóa dự án ${project.name}`}
              {...catalogButton}
              variant="ghost"
              bg="transparent"
              borderWidth="0"
              p="2"
              minH="40px"
              color="shell.muted"
              _hover={{ color: "shell.unread", bg: "#ef44441a" }}
              onClick={() => onDelete(project)}
            >
              <ShellIcon name="delete" size={16} />
            </Button>
          )}
          <Button
            asChild
            {...catalogPrimary}
            minH="34px"
            py="1.5"
            whiteSpace="normal"
            textAlign="center"
          >
            <Link
              to={`/projects/${project.id}/board`}
              aria-label={`Mở dự án ${project.name}`}
            >
              {project.status === "done" ? "Xem dự án" : "Vào dự án này"}
              <ShellIcon name="arrow_forward" size={14} />
            </Link>
          </Button>
        </HStack>
      </Flex>
    </Stack>
  );
}
