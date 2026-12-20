// Interactive member management, invite code sharing, and RBAC role assignment modal.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { SelectInput } from "@/components/ui/select-input";
import { authApi, projectsApi } from "@/lib/api";
import type { ProjectRole } from "@/lib/api-types";

const ROLE_OPTIONS: { value: ProjectRole; label: string }[] = [
  { value: "owner", label: "Trưởng nhóm (Owner)" },
  { value: "admin", label: "Quản trị viên (Admin)" },
  { value: "member", label: "Thành viên (Member)" },
];

export function MembersDialog({
  open,
  onClose,
  projectId,
}: {
  open: boolean;
  onClose: () => void;
  projectId?: string;
}) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { projects, refreshProjects } = useWorkspace();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState("");
  const project = projects.find((p) => p.id === projectId);

  const projectMembersQuery = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: () => projectsApi.listMembers(projectId!),
    enabled: open && Boolean(projectId),
  });

  const orgUsersQuery = useQuery({
    queryKey: ["org-users"],
    queryFn: () => authApi.listUsers(),
    enabled: open && !projectId,
  });

  const members = projectMembersQuery.data ?? [];
  const currentMemberRole = members.find((m) => m.userId === user?.id)?.role ?? "member";
  const canManageInvite = currentMemberRole === "owner" || currentMemberRole === "admin";
  const isOwner = currentMemberRole === "owner";

  const roleMutation = useMutation({
    mutationFn: ({ targetUserId, role }: { targetUserId: string; role: ProjectRole }) =>
      projectsApi.updateMemberRole(projectId!, targetUserId, role),
    onSuccess: () => {
      setFeedback("Đã cập nhật vai trò thành viên.");
      void queryClient.invalidateQueries({ queryKey: ["project-members", projectId] });
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Lỗi cập nhật vai trò"),
  });

  const removeMutation = useMutation({
    mutationFn: (targetUserId: string) => projectsApi.removeMember(projectId!, targetUserId),
    onSuccess: () => {
      setFeedback("Đã xóa thành viên khỏi dự án.");
      void queryClient.invalidateQueries({ queryKey: ["project-members", projectId] });
      void refreshProjects();
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Lỗi xóa thành viên"),
  });

  const regenerateMutation = useMutation({
    mutationFn: () => projectsApi.regenerateInviteCode(projectId!),
    onSuccess: () => {
      setFeedback("Đã tạo mã mời mới cho dự án.");
      void refreshProjects();
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : "Không thể tạo lại mã mời"),
  });

  function copyInviteCode() {
    if (!project?.inviteCode) return;
    void navigator.clipboard?.writeText(project.inviteCode);
    setFeedback(`Đã sao chép mã mời: ${project.inviteCode}`);
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (!next) {
          setFeedback("");
          onClose();
        }
      }}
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
            maxW="560px"
            w="full"
            overflow="hidden"
            fontFamily="'Inter Variable', sans-serif"
          >
            <Dialog.Header
              px="5"
              py="4"
              bg="shell.card"
              borderBottomWidth="1px"
              borderColor="shell.border"
            >
              <Dialog.Title fontSize="15px" fontWeight="700">
                {projectId
                  ? `${t("members.title")} — ${project?.name ?? projectId}`
                  : "Thành viên tổ chức (KTPM)"}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body p="5" maxH="480px" overflowY="auto">
              <Stack gap="4">
                {projectId && project && (
                  <Stack
                    p="3.5"
                    rounded="12px"
                    bg="shell.card"
                    borderWidth="1px"
                    borderColor="shell.amberBorder"
                    gap="2"
                  >
                    <Text fontSize="11px" color="shell.muted" textTransform="uppercase">
                      {t("members.inviteCode")}
                    </Text>
                    <Flex align="center" justify="space-between" gap="2" flexWrap="wrap">
                      <Text
                        fontFamily="mono"
                        fontSize="15px"
                        fontWeight="700"
                        color="shell.amberText"
                      >
                        {project.inviteCode ?? `INV-${project.id.toUpperCase()}`}
                      </Text>
                      <HStack gap="2">
                        <Button
                          size="xs"
                          bg="shell.amber"
                          color="shell.canvas"
                          fontWeight="700"
                          onClick={copyInviteCode}
                        >
                          {t("members.copyCode")}
                        </Button>
                        {canManageInvite && (
                          <Button
                            size="xs"
                            variant="outline"
                            borderColor="shell.border"
                            color="shell.fg"
                            onClick={() => regenerateMutation.mutate()}
                          >
                            {t("members.regenerateCode")}
                          </Button>
                        )}
                      </HStack>
                    </Flex>
                  </Stack>
                )}

                {feedback && (
                  <Text role="status" fontSize="12px" color="shell.amberText">
                    {feedback}
                  </Text>
                )}

                {projectId ? (
                  <Stack gap="2.5">
                    {members.map((member) => (
                      <Flex
                        key={member.userId}
                        p="3"
                        rounded="12px"
                        bg="shell.card"
                        borderWidth="1px"
                        borderColor="shell.border"
                        align="center"
                        justify="space-between"
                        gap="3"
                        flexWrap="wrap"
                      >
                        <HStack gap="3" minW="0">
                          <Flex
                            position="relative"
                            boxSize="9"
                            rounded="full"
                            bg="shell.amberBg"
                            color="shell.amber"
                            align="center"
                            justify="center"
                            fontWeight="700"
                            fontSize="12px"
                            flexShrink="0"
                          >
                            {member.initials}
                            <Box
                              position="absolute"
                              bottom="0"
                              right="0"
                              boxSize="2.5"
                              rounded="full"
                              bg={member.isOnline ? "shell.online" : "shell.subtle"}
                              borderWidth="2px"
                              borderColor="shell.card"
                            />
                          </Flex>
                          <Stack gap="0" minW="0">
                            <Text fontSize="13px" fontWeight="600" truncate>
                              {member.fullName}
                            </Text>
                            <Text fontSize="11px" color="shell.muted" truncate>
                              {member.email}
                            </Text>
                          </Stack>
                        </HStack>

                        <HStack gap="2">
                          {isOwner && member.userId !== user?.id ? (
                            <Box w="170px">
                              <SelectInput
                                aria-label={`Vai trò ${member.fullName}`}
                                value={member.role}
                                onValueChange={(nextRole) =>
                                  roleMutation.mutate({
                                    targetUserId: member.userId,
                                    role: nextRole as ProjectRole,
                                  })
                                }
                                options={ROLE_OPTIONS}
                                h="32px"
                                fontSize="11px"
                              />
                            </Box>
                          ) : (
                            <Badge
                              bg={member.role === "owner" ? "shell.amberBg" : "shell.panel"}
                              color={member.role === "owner" ? "shell.amber" : "shell.muted"}
                              textTransform="uppercase"
                              fontSize="10px"
                            >
                              {member.role}
                            </Badge>
                          )}

                          {canManageInvite &&
                            member.userId !== user?.id &&
                            member.role !== "owner" && (
                              <Button
                                size="xs"
                                variant="ghost"
                                color="shell.unread"
                                aria-label={`Xóa ${member.fullName}`}
                                onClick={() => removeMutation.mutate(member.userId)}
                              >
                                <ShellIcon name="person_remove" size={16} />
                              </Button>
                            )}
                        </HStack>
                      </Flex>
                    ))}
                  </Stack>
                ) : (
                  <Stack gap="2.5">
                    {(orgUsersQuery.data ?? []).map((orgUser) => (
                      <Flex
                        key={orgUser.id}
                        p="3"
                        rounded="12px"
                        bg="shell.card"
                        borderWidth="1px"
                        borderColor="shell.border"
                        align="center"
                        justify="space-between"
                        gap="3"
                      >
                        <HStack gap="3">
                          <Flex
                            boxSize="9"
                            rounded="full"
                            bg="shell.amberBg"
                            color="shell.amber"
                            align="center"
                            justify="center"
                            fontWeight="700"
                            fontSize="12px"
                          >
                            {orgUser.initials}
                          </Flex>
                          <Stack gap="0">
                            <Text fontSize="13px" fontWeight="600">
                              {orgUser.full_name}
                            </Text>
                            <Text fontSize="11px" color="shell.muted">
                              {orgUser.email}
                            </Text>
                          </Stack>
                        </HStack>
                        <Badge
                          bg={orgUser.is_online ? "#10b98122" : "shell.panel"}
                          color={orgUser.is_online ? "#34d399" : "shell.muted"}
                          fontSize="10px"
                        >
                          {orgUser.is_online ? "Online" : "Offline"}
                        </Badge>
                      </Flex>
                    ))}
                  </Stack>
                )}
              </Stack>
            </Dialog.Body>
            <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
              <CloseButton aria-label={t("common.close")} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
