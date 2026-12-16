// Live in-app notification center backed by Pub/Sub notifications API.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  IconButton,
  Portal,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/app/i18n-context";
import { notificationsApi } from "@/lib/api";
import type { NotificationItem } from "@/lib/api-types";
import { NOTIFICATIONS_QUERY_KEY } from "@/lib/query-keys";
import { ShellIcon } from "./shell-primitives";

export function NotificationsPopover({ radius }: { radius: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    queryFn: () => notificationsApi.list(false),
    refetchInterval: import.meta.env.MODE === "test" ? false : 15_000,
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: (updated) => {
      queryClient.setQueryData<NotificationItem[]>(
        NOTIFICATIONS_QUERY_KEY,
        (current = []) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
      );
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.setQueryData<NotificationItem[]>(
        NOTIFICATIONS_QUERY_KEY,
        (current = []) => current.map((item) => ({ ...item, is_read: true })),
      );
    },
  });

  function openNotification(item: NotificationItem) {
    if (!item.is_read) {
      markReadMutation.mutate(item.id);
    }
    setOpen(false);
    if (item.event_type.startsWith("meeting.")) {
      navigate(`/projects/${item.project_id}/calendar`);
    } else if (item.event_type.startsWith("task.")) {
      navigate(`/projects/${item.project_id}/board`);
    } else {
      navigate(`/projects/${item.project_id}/overview`);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: nextOpen }) => setOpen(nextOpen)}
      placement="center"
    >
      <Dialog.Trigger asChild>
        <IconButton
          aria-label={t("app.notifications")}
          variant="ghost"
          color="shell.muted"
          rounded={radius}
          boxSize="9"
          minW="9"
          position="relative"
        >
          <ShellIcon name="notifications" />
          {unreadCount > 0 && (
            <Flex
              position="absolute"
              top="0.5"
              right="0.5"
              minW="16px"
              h="16px"
              px="1"
              bg="shell.amber"
              color="shell.canvas"
              rounded="full"
              fontSize="10px"
              fontWeight="800"
              align="center"
              justify="center"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </Flex>
          )}
        </IconButton>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.700" backdropFilter="blur(3px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="16px"
            maxW="500px"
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
              <Flex w="full" align="center" justify="space-between" pe="8">
                <HStack gap="2">
                  <ShellIcon name="notifications_active" size={18} />
                  <Dialog.Title fontSize="15px" fontWeight="700">
                    {t("app.notifications")}
                  </Dialog.Title>
                  {unreadCount > 0 && (
                    <Badge bg="shell.amberBg" color="shell.amber" rounded="full">
                      {unreadCount}
                    </Badge>
                  )}
                </HStack>
                {unreadCount > 0 && (
                  <Button
                    size="xs"
                    variant="ghost"
                    color="shell.amberText"
                    onClick={() => markAllMutation.mutate()}
                  >
                    {t("app.markAllRead")}
                  </Button>
                )}
              </Flex>
            </Dialog.Header>
            <Dialog.Body p="4" maxH="420px" overflowY="auto">
              {notifications.length === 0 ? (
                <Stack align="center" py="8" gap="2" color="shell.muted">
                  <ShellIcon name="notifications_none" size={28} />
                  <Text fontSize="13px">{t("app.noNotifications")}</Text>
                </Stack>
              ) : (
                <Stack gap="2.5">
                  {notifications.map((item) => (
                    <chakra.button
                      key={item.id}
                      type="button"
                      textAlign="left"
                      w="full"
                      p="3.5"
                      rounded="12px"
                      bg={item.is_read ? "shell.canvas" : "shell.card"}
                      borderWidth="1px"
                      borderColor={item.is_read ? "shell.border" : "shell.amberBorder"}
                      _hover={{ borderColor: "shell.amber" }}
                      onClick={() => openNotification(item)}
                    >
                      <Flex justify="space-between" align="start" gap="2">
                        <Text fontSize="13px" fontWeight={item.is_read ? "500" : "700"}>
                          {item.title}
                        </Text>
                        {!item.is_read && (
                          <Box boxSize="2" rounded="full" bg="shell.amber" mt="1.5" flexShrink="0" />
                        )}
                      </Flex>
                      <Text fontSize="12px" color="shell.muted" mt="1">
                        {item.body}
                      </Text>
                      <HStack mt="2" gap="2" fontSize="10px" color="shell.subtle" fontFamily="mono">
                        <Badge
                          size="xs"
                          bg="shell.panel"
                          color="shell.muted"
                          borderWidth="1px"
                          borderColor="shell.border"
                        >
                          {item.event_type}
                        </Badge>
                        <Text>{item.channel_delivery}</Text>
                      </HStack>
                    </chakra.button>
                  ))}
                </Stack>
              )}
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
