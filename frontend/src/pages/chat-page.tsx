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
import {
  renderRichMessage,
  stripRichFormatting,
} from "@/components/workspace/chat-rich-text";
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
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  // Unified direct-message roster: one row per teammate merged with their existing DM channel state.
  const directMessageEntries = useMemo(() => {
    const matchedDmIds = new Set<string>();
    const teammates = members.filter((m) => m.userId !== user?.id);

    const memberEntries = teammates.map((member) => {
      const existingDm = dmChannels.find(
        (dm) =>
          dm.participantIds?.includes(member.userId) ||
          dm.name.toLowerCase() === member.fullName.toLowerCase(),
      );
      if (existingDm) matchedDmIds.add(existingDm.id);
      return {
        key: member.userId,
        userId: member.userId,
        name: member.fullName,
        isOnline: onlineUserIds.includes(member.userId) || member.isOnline,
        channel: existingDm ?? null,
        unreadCount: existingDm?.unreadCount ?? 0,
      };
    });

    // Preserve any legacy DM channels whose teammate isn't in the current members list.
    const orphanDms = dmChannels
      .filter((dm) => !matchedDmIds.has(dm.id))
      .map((dm) => ({
        key: dm.id,
        userId: null as string | null,
        name: dm.name,
        isOnline: false,
        channel: dm,
        unreadCount: dm.unreadCount,
      }));

    return [...memberEntries, ...orphanDms];
  }, [members, user?.id, dmChannels, onlineUserIds]);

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
      h="100dvh"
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
          {directMessageEntries.map((entry) => {
            const isActive =
              Boolean(entry.channel) && activeChannel?.id === entry.channel?.id;
            return (
              <Button
                key={entry.key}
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
                _hover={{
                  bg: isActive ? "shell.amberBg" : "#1c2638",
                  color: isActive ? "shell.amberText" : "shell.fg",
                }}
                onClick={() => {
                  if (entry.channel) {
                    selectChannel(entry.channel);
                  } else if (entry.userId) {
                    startDirectMessage(entry.userId, entry.name);
                  }
                }}
              >
                <HStack gap="2" minW="0">
                  <Box
                    boxSize="2"
                    rounded="full"
                    bg={entry.isOnline ? "shell.online" : "shell.subtle"}
                    flexShrink="0"
                  />
                  <Text truncate fontSize="13px">
                    {entry.name}
                  </Text>
                </HStack>
                {entry.unreadCount > 0 && (
                  <Badge
                    bg="shell.amber"
                    color="shell.canvas"
                    rounded="full"
                    fontSize="10px"
                  >
                    {entry.unreadCount}
                  </Badge>
                )}
              </Button>
            );
          })}
        </Stack>
      </Flex>

      {/* Main Message Panel */}
      <Flex direction="column" flex="1" minW="0" minH="0">
        <Flex
          pl={{ base: "14", md: "6" }}
          pr={{ base: "4", md: "6" }}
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

              const avatarNode = (
                <Flex
                  position="relative"
                  boxSize="8"
                  rounded="full"
                  bg={isOwn ? "shell.amberBg" : "shell.card"}
                  color={isOwn ? "shell.amber" : "shell.fg"}
                  borderWidth="1px"
                  borderColor={isOwn ? "shell.amberBorder" : "shell.border"}
                  align="center"
                  justify="center"
                  fontSize="11px"
                  fontWeight="700"
                  flexShrink="0"
                  mt="5"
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
              );

              const actionsNode = !msg.isDeleted && !isEditing && (
                <HStack
                  gap="0.5"
                  alignSelf="center"
                  flexShrink="0"
                  opacity={{ base: 1, md: 0.72 }}
                  transition="opacity 150ms ease"
                  _groupHover={{ opacity: 1 }}
                  _focusWithin={{ opacity: 1 }}
                >
                  <Button
                    size="xs"
                    variant="ghost"
                    color="shell.muted"
                    _hover={{ bg: "shell.card", color: "shell.fg" }}
                    aria-label="Trả lời tin nhắn"
                    onClick={() => setReplyTo(msg)}
                  >
                    <ShellIcon name="reply" size={15} />
                  </Button>
                  {isOwn && (
                    <>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="shell.muted"
                        _hover={{ bg: "shell.card", color: "shell.fg" }}
                        aria-label="Sửa tin nhắn"
                        onClick={() => {
                          setEditingId(msg.id);
                          setEditingDraft(stripRichFormatting(msg.content));
                        }}
                      >
                        <ShellIcon name="edit" size={15} />
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="shell.unread"
                        _hover={{ bg: "shell.card" }}
                        aria-label="Thu hồi tin nhắn"
                        onClick={() => deleteMutation.mutate(msg.id)}
                      >
                        <ShellIcon name="delete" size={15} />
                      </Button>
                    </>
                  )}
                </HStack>
              );

              return (
                <Flex
                  key={msg.id}
                  data-message-side={isOwn ? "right" : "left"}
                  className="group"
                  w="full"
                  justify={isOwn ? "flex-end" : "flex-start"}
                  align="flex-start"
                  gap="2.5"
                >
                  {!isOwn && avatarNode}

                  <Flex
                    direction="column"
                    align={isOwn ? "flex-end" : "flex-start"}
                    maxW={{ base: "84%", md: "70%" }}
                    minW="0"
                  >
                    {/* Sender metadata */}
                    <HStack
                      gap="2"
                      mb="1"
                      px="1"
                      flexDirection={isOwn ? "row-reverse" : "row"}
                    >
                      <Text
                        fontSize="12px"
                        fontWeight="600"
                        color={isOwn ? "shell.amberText" : "shell.fg"}
                      >
                        {msg.senderName}
                      </Text>
                      <Text fontFamily="mono" fontSize="10.5px" color="shell.subtle">
                        {formatMsgTime(msg.createdAt)}
                      </Text>
                      {msg.isEdited && !msg.isDeleted && (
                        <Text fontSize="10px" color="shell.subtle">
                          ({t("chat.edited")})
                        </Text>
                      )}
                    </HStack>

                    {/* Bubble + side actions */}
                    <Flex
                      align="center"
                      gap="1.5"
                      flexDirection={isOwn ? "row-reverse" : "row"}
                      maxW="full"
                    >
                      {isEditing ? (
                        <chakra.form
                          w={{ base: "260px", sm: "360px", md: "440px" }}
                          maxW="full"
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
                              rounded="10px"
                            />
                            <Button
                              type="submit"
                              size="xs"
                              bg="shell.amber"
                              color="shell.canvas"
                            >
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
                          px="3.5"
                          py="2.5"
                          rounded="16px"
                          roundedTopRight={isOwn ? "4px" : "16px"}
                          roundedTopLeft={isOwn ? "16px" : "4px"}
                          bg={
                            msg.isDeleted
                              ? "shell.canvas"
                              : isOwn
                                ? "#f59e0b1f"
                                : "shell.card"
                          }
                          borderWidth="1px"
                          borderColor={
                            msg.isDeleted
                              ? "shell.border"
                              : isOwn
                                ? "shell.amberBorder"
                                : "shell.border"
                          }
                          shadow={msg.isDeleted ? "none" : "0 2px 10px #00000028"}
                          fontSize="13.5px"
                          lineHeight="1.55"
                          fontStyle={msg.isDeleted ? "italic" : "normal"}
                          color={msg.isDeleted ? "shell.subtle" : "shell.fg"}
                          whiteSpace="pre-wrap"
                          overflowWrap="anywhere"
                        >
                          {parentMsg && (
                            <Box
                              mb="2"
                              px="2.5"
                              py="1.5"
                              rounded="8px"
                              bg={isOwn ? "#0b0f1766" : "shell.panel"}
                              borderLeftWidth="2px"
                              borderLeftColor="shell.amber"
                              fontSize="12px"
                              color="shell.muted"
                            >
                              <Text
                                fontWeight="600"
                                fontSize="11px"
                                color="shell.amberText"
                              >
                                {parentMsg.senderName}
                              </Text>
                              <Text truncate>
                                {stripRichFormatting(parentMsg.content)}
                              </Text>
                            </Box>
                          )}
                          {msg.isDeleted
                            ? msg.content
                            : renderRichMessage(msg.content)}
                        </Box>
                      )}

                      {actionsNode}
                    </Flex>
                  </Flex>

                  {isOwn && avatarNode}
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
