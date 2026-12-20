// Realtime Team Chat supporting project channels, private 1:1 DMs, replies, edit/recall, unread badges, typing and presence.
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Input,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { ChannelDialog } from "@/components/workspace/channel-dialog";
import { ChatComposer } from "@/components/workspace/chat-composer";
import { chatApi, projectsApi } from "@/lib/api";
import type { ChatChannel, ChatMessage } from "@/lib/api-types";
import { useProjectWebSocket, type RealtimePacket } from "@/lib/ws";
import "@/components/workspace/workspace.css";

function formatMsgTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16);
  return date.toLocaleTimeString("vi", { hour: "2-digit", minute: "2-digit" });
}

export function ChatPage() {
  const { projectId = "teamhub" } = useParams();
  const { user, token } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const streamRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | undefined>(undefined);

  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState("");
  const [onlineOverride, setOnlineOverride] = useState<string[] | null>(null);

  const channelsQueryKey = useMemo(() => ["chat-channels", projectId], [projectId]);
  const channelsQuery = useQuery({
    queryKey: channelsQueryKey,
    queryFn: () => chatApi.listChannels(projectId),
  });

  const membersQuery = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: () => projectsApi.listMembers(projectId),
  });

  const channels = useMemo(
    () => channelsQuery.data?.channels ?? [],
    [channelsQuery.data],
  );
  const groupChannels = useMemo(
    () => channels.filter((c) => !c.isDirect),
    [channels],
  );
  const dmChannels = useMemo(
    () => channels.filter((c) => c.isDirect),
    [channels],
  );
  const onlineUserIds = useMemo(
    () => onlineOverride ?? channelsQuery.data?.onlineUserIds ?? [],
    [onlineOverride, channelsQuery.data],
  );
  const members = membersQuery.data ?? [];

  const requestedChannel = params.get("channel");
  const activeChannel: ChatChannel | undefined = useMemo(() => {
    if (requestedChannel) {
      const matched = channels.find(
        (c) =>
          c.id === requestedChannel ||
          c.name.toLowerCase() === requestedChannel.toLowerCase(),
      );
      if (matched) return matched;
    }
    return groupChannels[0] ?? channels[0];
  }, [requestedChannel, channels, groupChannels]);

  const activeChannelRef = activeChannel?.id ?? requestedChannel ?? "dev-team";
  const messagesQueryKey = useMemo(
    () => ["chat-messages", projectId, activeChannelRef],
    [projectId, activeChannelRef],
  );

  const messagesQuery = useQuery({
    queryKey: messagesQueryKey,
    queryFn: () => chatApi.listMessages(projectId, activeChannelRef),
    enabled: Boolean(activeChannel),
  });

  const messages = useMemo(
    () => messagesQuery.data?.items ?? [],
    [messagesQuery.data],
  );
  const typingUserIds = useMemo(
    () =>
      (messagesQuery.data?.typingUserIds ?? []).filter((uid) => uid !== user?.id),
    [messagesQuery.data, user?.id],
  );

  // Listen for Header quick-create channel event
  useEffect(() => {
    const open = () => setChannelDialogOpen(true);
    window.addEventListener("teamhub:create-channel", open);
    return () => window.removeEventListener("teamhub:create-channel", open);
  }, []);

  // Mark channel as read whenever active channel changes or new messages arrive
  useEffect(() => {
    if (!activeChannel) return;
    if (activeChannel.unreadCount > 0) {
      void chatApi.markChannelRead(projectId, activeChannel.id).then(() => {
        void queryClient.invalidateQueries({ queryKey: channelsQueryKey });
      });
    }
  }, [activeChannel, projectId, queryClient, channelsQueryKey]);

  // Auto-scroll message stream on new messages
  useEffect(() => {
    const el = streamRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, activeChannelRef]);

  // Live WebSocket subscription for incoming messages, edits, deletions, typing and presence
  const handleWsEvent = useCallback(
    (packet: RealtimePacket) => {
      if (packet.event === "presence.updated") {
        const list = packet.data?.onlineUserIds;
        if (Array.isArray(list)) {
          setOnlineOverride(list.map(String));
        }
        return;
      }
      if (packet.event.startsWith("chat.")) {
        void queryClient.invalidateQueries({ queryKey: messagesQueryKey });
        void queryClient.invalidateQueries({ queryKey: channelsQueryKey });
      }
    },
    [queryClient, messagesQueryKey, channelsQueryKey],
  );
  const { connected: wsConnected } = useProjectWebSocket(
    projectId,
    token,
    user?.id,
    handleWsEvent,
  );

  const sendMutation = useMutation({
    mutationFn: ({ content, replyToId }: { content: string; replyToId?: string | null }) =>
      chatApi.sendMessage(projectId, activeChannel?.id ?? activeChannelRef, { content, replyToId }),
    onSuccess: () => {
      setReplyTo(null);
      void queryClient.invalidateQueries({ queryKey: ["chat-messages", projectId] });
      void queryClient.invalidateQueries({ queryKey: channelsQueryKey });
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ messageId, content }: { messageId: string; content: string }) =>
      chatApi.editMessage(projectId, messageId, content),
    onSuccess: () => {
      setEditingId(null);
      setEditingDraft("");
      void queryClient.invalidateQueries({ queryKey: messagesQueryKey });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (messageId: string) => chatApi.deleteMessage(projectId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: messagesQueryKey });
    },
  });

  const createChannelMutation = useMutation({
    mutationFn: (payload: {
      name: string;
      description?: string;
      isDirect?: boolean;
      participantIds?: string[];
    }) => chatApi.createChannel(projectId, payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: channelsQueryKey });
      setParams({ channel: created.id });
    },
  });

  function selectChannel(ch: ChatChannel) {
    setReplyTo(null);
    setEditingId(null);
    setParams({ channel: ch.isDirect ? ch.id : ch.name });
  }

  function startDirectMessage(targetUserId: string, targetName: string) {
    if (!user || targetUserId === user.id) return;
    createChannelMutation.mutate({
      name: targetName,
      description: `Hội thoại trực tiếp với ${targetName}`,
      isDirect: true,
      participantIds: [user.id, targetUserId],
    });
  }

  // Throttle typing indicator notifications to backend
  const handleTyping = useCallback(
    (isTyping: boolean) => {
      if (!activeChannel) return;
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (isTyping) {
        void chatApi.setTyping(projectId, activeChannel.id, true);
        typingTimerRef.current = window.setTimeout(() => {
          void chatApi.setTyping(projectId, activeChannel.id, false);
        }, 3000);
      } else {
        void chatApi.setTyping(projectId, activeChannel.id, false);
      }
    },
    [activeChannel, projectId],
  );

  const typingNames = typingUserIds.map((uid) => {
    const m = members.find((item) => item.userId === uid);
    return m?.fullName ?? uid;
  });

  return (
    <Flex
      direction={{ base: "column", md: "row" }}
      h="calc(100vh - 64px)"
      bg="shell.canvas"
      color="shell.fg"
      fontFamily="'Inter Variable', sans-serif"
      overflow="hidden"
    >
      {/* Left Channel & DM Sidebar */}
      <Flex
        as="aside"
        aria-label="Kênh trò chuyện"
        direction="column"
        w={{ base: "full", md: "260px" }}
        maxH={{ base: "210px", md: "full" }}
        bg="shell.panel"
        borderRightWidth={{ base: "0", md: "1px" }}
        borderBottomWidth={{ base: "1px", md: "0" }}
        borderColor="shell.border"
        overflowY="auto"
        flexShrink="0"
        p="3.5"
        gap="4"
      >
        <Stack gap="1.5">
          <Flex justify="space-between" align="center" px="1.5">
            <Text
              fontSize="11px"
              fontWeight="700"
              textTransform="uppercase"
              letterSpacing="0.06em"
              color="shell.subtle"
            >
              {t("chat.channels")}
            </Text>
            <Button
              size="xs"
              variant="ghost"
              color="shell.amberText"
              aria-label={t("chat.newChannel")}
              onClick={() => setChannelDialogOpen(true)}
            >
              <ShellIcon name="add" size={16} />
            </Button>
          </Flex>
          {groupChannels.map((ch) => {
            const isActive = activeChannel?.id === ch.id;
            return (
              <Button
                key={ch.id}
                size="sm"
                variant="ghost"
                justifyContent="space-between"
                rounded="10px"
                px="2.5"
                h="36px"
                bg={isActive ? "shell.amberBg" : "transparent"}
                color={isActive ? "shell.amberText" : "shell.muted"}
                borderWidth="1px"
                borderColor={isActive ? "shell.amberBorder" : "transparent"}
                fontWeight={isActive ? "700" : "500"}
                onClick={() => selectChannel(ch)}
              >
                <HStack gap="1.5" minW="0">
                  <Text color={isActive ? "shell.amber" : "shell.subtle"}>#</Text>
                  <Text truncate>{ch.name}</Text>
                </HStack>
                {ch.unreadCount > 0 && (
                  <Badge bg="shell.amber" color="shell.canvas" rounded="full" fontSize="10px">
                    {ch.unreadCount}
                  </Badge>
                )}
              </Button>
            );
          })}
        </Stack>

        <Stack gap="1.5">
          <Text
            px="1.5"
            fontSize="11px"
            fontWeight="700"
            textTransform="uppercase"
            letterSpacing="0.06em"
            color="shell.subtle"
          >
            {t("chat.directMessages")}
          </Text>
          {dmChannels.map((dm) => {
            const isActive = activeChannel?.id === dm.id;
            return (
              <Button
                key={dm.id}
                size="sm"
                variant="ghost"
                justifyContent="space-between"
                rounded="10px"
                px="2.5"
                h="34px"
                bg={isActive ? "shell.amberBg" : "transparent"}
                color={isActive ? "shell.amberText" : "shell.muted"}
                onClick={() => selectChannel(dm)}
              >
                <HStack gap="2" minW="0">
                  <ShellIcon name="chat_bubble" size={14} />
                  <Text truncate>{dm.name}</Text>
                </HStack>
                {dm.unreadCount > 0 && (
                  <Badge bg="shell.amber" color="shell.canvas" rounded="full" fontSize="10px">
                    {dm.unreadCount}
                  </Badge>
                )}
              </Button>
            );
          })}

          {members
            .filter((m) => m.userId !== user?.id)
            .map((member) => {
              const isOnline = onlineUserIds.includes(member.userId) || member.isOnline;
              return (
                <Button
                  key={member.userId}
                  size="xs"
                  variant="ghost"
                  justifyContent="space-between"
                  rounded="8px"
                  px="2.5"
                  h="32px"
                  color="shell.muted"
                  _hover={{ bg: "shell.card", color: "shell.fg" }}
                  onClick={() => startDirectMessage(member.userId, member.fullName)}
                >
                  <HStack gap="2" minW="0">
                    <Box
                      boxSize="2"
                      rounded="full"
                      bg={isOnline ? "shell.online" : "shell.subtle"}
                      flexShrink="0"
                    />
                    <Text truncate fontSize="12px">
                      {member.fullName}
                    </Text>
                  </HStack>
                  <ShellIcon name="maps_ugc" size={13} />
                </Button>
              );
            })}
        </Stack>
      </Flex>

      {/* Main Message Panel */}
      <Flex direction="column" flex="1" minW="0" minH="0">
        <Flex
          px={{ base: "4", md: "6" }}
          py="3.5"
          bg="shell.panel"
          borderBottomWidth="1px"
          borderColor="shell.border"
          align="center"
          justify="space-between"
          gap="3"
          flexShrink="0"
        >
          <Stack gap="0.5" minW="0">
            <HStack gap="2">
              <Heading as="h2" fontSize="16px" fontWeight="700" truncate>
                {activeChannel
                  ? activeChannel.isDirect
                    ? activeChannel.name
                    : activeChannel.name
                  : "dev-team"}
              </Heading>
              <Badge
                bg={wsConnected ? "#10b98122" : "shell.card"}
                color={wsConnected ? "#34d399" : "shell.muted"}
                fontSize="10px"
                rounded="full"
              >
                {wsConnected ? "Live WS" : `${onlineUserIds.length} online`}
              </Badge>
            </HStack>
            {activeChannel?.description && (
              <Text fontSize="12px" color="shell.muted" truncate>
                {activeChannel.description}
              </Text>
            )}
          </Stack>

          <Button
            size="xs"
            variant="outline"
            bg="shell.card"
            borderColor="shell.border"
            color="shell.amberText"
            rounded="8px"
            gap="1.5"
            onClick={() => navigate(`/projects/${projectId}/board`)}
          >
            <ShellIcon name="view_kanban" size={15} />
            {t("chat.openBoard")}
          </Button>
        </Flex>

        <Stack
          ref={streamRef}
          role="log"
          aria-label="Tin nhắn"
          data-message-stream=""
          flex="1"
          minH="0"
          overflowY="auto"
          px={{ base: "4", md: "6" }}
          py="5"
          gap="4"
        >
          {messages.length === 0 ? (
            <Stack align="center" justify="center" py="12" color="shell.muted" gap="2">
              <ShellIcon name="forum" size={32} />
              <Text fontSize="13px">
                Chưa có tin nhắn nào trong kênh này. Hãy bắt đầu cuộc trò chuyện!
              </Text>
            </Stack>
          ) : (
            messages.map((msg) => {
              const isOwn = msg.senderId === user?.id;
              const parentMsg = msg.replyToId
                ? messages.find((item) => item.id === msg.replyToId)
                : null;
              const isOnline = onlineUserIds.includes(msg.senderId);
              const isEditing = editingId === msg.id;

              return (
                <Flex key={msg.id} gap="3.5" align="start">
                  <Flex
                    position="relative"
                    boxSize="9"
                    rounded="full"
                    bg={isOwn ? "shell.amberBg" : "shell.card"}
                    color={isOwn ? "shell.amber" : "shell.fg"}
                    borderWidth="1px"
                    borderColor={isOwn ? "shell.amberBorder" : "shell.border"}
                    align="center"
                    justify="center"
                    fontSize="12px"
                    fontWeight="700"
                    flexShrink="0"
                  >
                    {msg.senderName.slice(0, 2).toUpperCase()}
                    {isOnline && (
                      <Box
                        position="absolute"
                        bottom="0"
                        right="0"
                        boxSize="2.5"
                        rounded="full"
                        bg="shell.online"
                        borderWidth="2px"
                        borderColor="shell.canvas"
                      />
                    )}
                  </Flex>

                  <Box flex="1" maxW="760px" minW="0">
                    <Flex align="center" justify="space-between" gap="2">
                      <HStack gap="2">
                        <Text fontSize="13.5px" fontWeight="700" color={isOwn ? "shell.amberText" : "shell.fg"}>
                          {msg.senderName}
                        </Text>
                        <Text fontFamily="mono" fontSize="11px" color="shell.subtle">
                          {formatMsgTime(msg.createdAt)}
                        </Text>
                        {msg.isEdited && !msg.isDeleted && (
                          <Text fontSize="10px" color="shell.subtle">
                            ({t("chat.edited")})
                          </Text>
                        )}
                      </HStack>

                      {!msg.isDeleted && !isEditing && (
                        <HStack gap="1">
                          <Button
                            size="xs"
                            variant="ghost"
                            color="shell.muted"
                            aria-label="Trả lời tin nhắn"
                            onClick={() => setReplyTo(msg)}
                          >
                            <ShellIcon name="reply" size={14} />
                          </Button>
                          {isOwn && (
                            <>
                              <Button
                                size="xs"
                                variant="ghost"
                                color="shell.muted"
                                aria-label="Sửa tin nhắn"
                                onClick={() => {
                                  setEditingId(msg.id);
                                  setEditingDraft(msg.content);
                                }}
                              >
                                <ShellIcon name="edit" size={14} />
                              </Button>
                              <Button
                                size="xs"
                                variant="ghost"
                                color="shell.unread"
                                aria-label="Thu hồi tin nhắn"
                                onClick={() => deleteMutation.mutate(msg.id)}
                              >
                                <ShellIcon name="delete" size={14} />
                              </Button>
                            </>
                          )}
                        </HStack>
                      )}
                    </Flex>

                    {parentMsg && (
                      <Box
                        mt="1.5"
                        px="2.5"
                        py="1.5"
                        rounded="8px"
                        bg="shell.card"
                        borderLeftWidth="2px"
                        borderLeftColor="shell.amber"
                        fontSize="12px"
                        color="shell.muted"
                      >
                        <Text fontWeight="600" fontSize="11px" color="shell.amberText">
                          {parentMsg.senderName}
                        </Text>
                        <Text truncate>{parentMsg.content}</Text>
                      </Box>
                    )}

                    {isEditing ? (
                      <chakra.form
                        mt="2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (editingDraft.trim()) {
                            editMutation.mutate({
                              messageId: msg.id,
                              content: editingDraft.trim(),
                            });
                          }
                        }}
                      >
                        <HStack gap="2">
                          <Input
                            aria-label="Chỉnh sửa nội dung tin nhắn"
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            bg="shell.card"
                            borderColor="shell.amber"
                            color="shell.fg"
                            size="sm"
                            rounded="8px"
                          />
                          <Button type="submit" size="xs" bg="shell.amber" color="shell.canvas">
                            Lưu
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => setEditingId(null)}
                          >
                            Hủy
                          </Button>
                        </HStack>
                      </chakra.form>
                    ) : (
                      <Box
                        mt="1.5"
                        p="3"
                        rounded="14px"
                        bg={msg.isDeleted ? "shell.canvas" : "shell.panel"}
                        borderWidth="1px"
                        borderColor={msg.isDeleted ? "shell.border" : "#1f293db3"}
                        fontSize="13.5px"
                        fontStyle={msg.isDeleted ? "italic" : "normal"}
                        color={msg.isDeleted ? "shell.subtle" : "shell.fg"}
                        whiteSpace="pre-wrap"
                        overflowWrap="anywhere"
                      >
                        {msg.content}
                      </Box>
                    )}
                  </Box>
                </Flex>
              );
            })
          )}
        </Stack>

        {typingNames.length > 0 && (
          <Box px="6" py="1" fontSize="12px" color="shell.amberText">
            {typingNames.join(", ")} {t("chat.typing")}
          </Box>
        )}

        <ChatComposer
          key={activeChannelRef}
          channel={activeChannel?.name ?? "dev-team"}
          isDirect={Boolean(activeChannel?.isDirect)}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onTyping={handleTyping}
          onSend={(content) =>
            sendMutation.mutate({ content, replyToId: replyTo?.id ?? null })
          }
        />
      </Flex>

      <ChannelDialog
        open={channelDialogOpen}
        onClose={() => setChannelDialogOpen(false)}
        onCreate={(vals) => createChannelMutation.mutate(vals)}
      />
    </Flex>
  );
}
