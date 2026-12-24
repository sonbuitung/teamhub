// Task detail modal with 3-zone hierarchy: Header, Body (metadata, description, subtasks checklist, attachments, tabbed comments & activity timeline), and Footer actions.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  Input,
  Portal,
  SimpleGrid,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { useAuth } from "@/app/auth-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import {
  modalBackdropProps,
  modalBodyProps,
  modalCloseButtonProps,
  modalContentProps,
  modalFooterProps,
  modalHeaderProps,
  modalInputProps,
  modalOutlineButtonProps,
  modalPrimaryButtonProps,
  modalSectionLabelProps,
} from "@/components/ui/app-modal";
import { tasksApi } from "@/lib/api";
import type { KanbanColumn, TaskItem } from "@/lib/api-types";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Không thể đọc tệp đã chọn."));
    reader.readAsDataURL(file);
  });
}

const activityIconMap: Record<string, string> = {
  created: "add_circle",
  updated: "edit",
  moved: "swap_horiz",
  commented: "chat_bubble_outline",
  subtask_added: "playlist_add",
  subtask_toggled: "task_alt",
  subtask_deleted: "playlist_remove",
  attachment_added: "attach_file",
  attachment_deleted: "delete_outline",
};

const priorityMeta = {
  high: { label: "Ưu tiên cao", bg: "#ef444426", color: "#f87171", border: "#ef44444d" },
  medium: { label: "Trung bình", bg: "shell.amberBg", color: "shell.amberText", border: "shell.amberBorder" },
  low: { label: "Thấp", bg: "#0ea5e926", color: "#38bdf8", border: "#0ea5e94d" },
} as const;

export function TaskDetailDialog({
  projectId,
  task,
  columns,
  onClose,
  onEdit,
  onDelete,
  onToggleComplete,
}: {
  projectId: string;
  task: TaskItem | null;
  columns: KanbanColumn[];
  onClose: () => void;
  onEdit: (task: TaskItem) => void;
  onDelete: (taskId: string) => void;
  onToggleComplete: (task: TaskItem) => void;
}) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const commentForm = useForm({ defaultValues: { content: "" } });
  const subtaskForm = useForm({ defaultValues: { title: "" } });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<"comments" | "activity">("comments");
  const [uploadError, setUploadError] = useState("");

  const refreshBoard = () => {
    void queryClient.invalidateQueries({
      queryKey: ["tasks-board", projectId],
    });
  };

  const commentsQuery = useQuery({
    queryKey: ["task-comments", projectId, task?.id],
    queryFn: () => tasksApi.listComments(projectId, task!.id),
    enabled: Boolean(task),
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) => tasksApi.addComment(projectId, task!.id, content),
    onSuccess: () => {
      commentForm.reset();
      void queryClient.invalidateQueries({
        queryKey: ["task-comments", projectId, task?.id],
      });
      refreshBoard();
    },
  });

  const addSubtaskMutation = useMutation({
    mutationFn: (title: string) => tasksApi.addSubtask(projectId, task!.id, title),
    onSuccess: () => {
      subtaskForm.reset();
      refreshBoard();
    },
  });

  const toggleSubtaskMutation = useMutation({
    mutationFn: ({ subtaskId, done }: { subtaskId: string; done: boolean }) =>
      tasksApi.updateSubtask(projectId, task!.id, subtaskId, { done }),
    onSuccess: refreshBoard,
  });

  const deleteSubtaskMutation = useMutation({
    mutationFn: (subtaskId: string) =>
      tasksApi.deleteSubtask(projectId, task!.id, subtaskId),
    onSuccess: refreshBoard,
  });

  const uploadAttachmentMutation = useMutation({
    mutationFn: (payload: {
      filename: string;
      contentType: string;
      contentBase64: string;
      size: number;
    }) => tasksApi.uploadAttachment(projectId, task!.id, payload),
    onSuccess: () => {
      setUploadError("");
      refreshBoard();
    },
    onError: (err) => {
      setUploadError(err instanceof Error ? err.message : "Tải tệp thất bại.");
    },
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: (attachmentId: string) =>
      tasksApi.deleteAttachment(projectId, task!.id, attachmentId),
    onSuccess: refreshBoard,
  });

  const submitComment = commentForm.handleSubmit(({ content }) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    addCommentMutation.mutate(trimmed);
  });

  const submitSubtask = subtaskForm.handleSubmit(({ title }) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    addSubtaskMutation.mutate(trimmed);
  });

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !task) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("Tệp vượt quá giới hạn 10 MB.");
      return;
    }
    try {
      setUploadError("");
      const contentBase64 = await fileToBase64(file);
      uploadAttachmentMutation.mutate({
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        contentBase64,
        size: file.size,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Không thể đọc tệp.");
    }
  }

  const colTitle =
    columns.find((c) => c.position === task?.column)?.title ?? `Cột ${task?.column ?? 0}`;
  const pStyle = task ? priorityMeta[task.priority] : priorityMeta.medium;
  const comments = commentsQuery.data ?? [];
  const subtasks = task?.subtasks ?? [];
  const subtaskDone = subtasks.filter((s) => s.done).length;
  const subtaskPct = subtasks.length ? Math.round((subtaskDone / subtasks.length) * 100) : 0;
  const attachments = task?.attachments ?? [];
  const activities = [...(task?.activities ?? [])].reverse();

  return (
    <Dialog.Root
      open={Boolean(task)}
      onOpenChange={({ open }) => {
        if (!open) onClose();
      }}
      placement="center"
      size="lg"
    >
      <Portal>
        <Dialog.Backdrop {...modalBackdropProps} />
        <Dialog.Positioner p="4">
          <Dialog.Content {...modalContentProps} maxW="620px">
            {task && (
              <>
                {/* Zone 1: Header with status pills + crisp primary title */}
                <Dialog.Header {...modalHeaderProps}>
                  <Stack gap="2.5" pe="10">
                    <HStack gap="2" flexWrap="wrap">
                      <Badge
                        bg={pStyle.bg}
                        color={pStyle.color}
                        borderWidth="1px"
                        borderColor={pStyle.border}
                        px="2"
                        py="0.5"
                        rounded="6px"
                        fontSize="10.5px"
                      >
                        {pStyle.label}
                      </Badge>
                      <Badge
                        bg="shell.panel"
                        color="shell.muted"
                        borderWidth="1px"
                        borderColor="shell.border"
                        px="2"
                        py="0.5"
                        rounded="6px"
                        fontSize="10.5px"
                      >
                        {colTitle}
                      </Badge>
                      {task.isCompleted && (
                        <Badge
                          bg="#10b98126"
                          color="#34d399"
                          borderWidth="1px"
                          borderColor="#10b9814d"
                          px="2"
                          py="0.5"
                          rounded="6px"
                          fontSize="10.5px"
                        >
                          Đã hoàn thành
                        </Badge>
                      )}
                    </HStack>
                    <Dialog.Title
                      fontSize="18px"
                      fontWeight="700"
                      lineHeight="1.35"
                      letterSpacing="-0.015em"
                    >
                      {task.title}
                    </Dialog.Title>
                  </Stack>
                </Dialog.Header>

                {/* Zone 2: Structured Body */}
                <Dialog.Body {...modalBodyProps}>
                  <Stack gap="5">
                    {/* Structured 3-column metadata card */}
                    <SimpleGrid
                      columns={{ base: 1, sm: 3 }}
                      gap="4"
                      p="4"
                      rounded="12px"
                      bg="#0e1422"
                      borderWidth="1px"
                      borderColor="shell.border"
                    >
                      <Stack gap="1.5" minW="0">
                        <Text {...modalSectionLabelProps}>Người thực hiện</Text>
                        <HStack gap="2" minW="0">
                          <Flex
                            boxSize="6"
                            rounded="full"
                            bg="shell.amberBg"
                            color="shell.amber"
                            align="center"
                            justify="center"
                            fontSize="10px"
                            fontWeight="700"
                            flexShrink="0"
                          >
                            {task.assignee.slice(0, 2).toUpperCase()}
                          </Flex>
                          <Text fontSize="13px" fontWeight="600" color="shell.fg" truncate>
                            {task.assignee}
                          </Text>
                        </HStack>
                      </Stack>

                      <Stack gap="1.5" minW="0">
                        <Text {...modalSectionLabelProps}>Hạn chót</Text>
                        <HStack gap="1.5" color="shell.amberText">
                          <ShellIcon name="event" size={15} />
                          <Text fontFamily="mono" fontSize="13px" fontWeight="600">
                            {task.deadline}
                          </Text>
                        </HStack>
                      </Stack>

                      <Stack gap="1.5" minW="0">
                        <Text {...modalSectionLabelProps}>Nhãn</Text>
                        {task.labels.length > 0 ? (
                          <HStack gap="1.5" flexWrap="wrap">
                            {task.labels.map((lbl) => (
                              <Badge
                                key={lbl}
                                bg="shell.card"
                                color="shell.fg"
                                borderWidth="1px"
                                borderColor="shell.border"
                                rounded="6px"
                                px="2"
                                py="0.5"
                                fontSize="10.5px"
                              >
                                {lbl}
                              </Badge>
                            ))}
                          </HStack>
                        ) : (
                          <Text fontSize="12px" color="shell.subtle">
                            Không có nhãn
                          </Text>
                        )}
                      </Stack>
                    </SimpleGrid>

                    {/* Description section */}
                    <Stack gap="2">
                      <Text {...modalSectionLabelProps}>Mô tả công việc</Text>
                      <Box
                        p="3.5"
                        rounded="12px"
                        bg="shell.card"
                        borderWidth="1px"
                        borderColor="shell.border"
                      >
                        <Text
                          fontSize="13.5px"
                          lineHeight="1.6"
                          whiteSpace="pre-wrap"
                          color={task.description ? "shell.fg" : "shell.subtle"}
                        >
                          {task.description || "Chưa có mô tả chi tiết."}
                        </Text>
                      </Box>
                    </Stack>

                    {/* Subtasks / Checklist section */}
                    <Stack gap="2.5">
                      <Flex align="center" justify="space-between" gap="2">
                        <HStack gap="2">
                          <Text {...modalSectionLabelProps}>
                            Công việc con ({subtaskDone}/{subtasks.length})
                          </Text>
                          {subtasks.length > 0 && (
                            <Badge
                              bg={subtaskDone === subtasks.length ? "#10b98126" : "shell.amberBg"}
                              color={
                                subtaskDone === subtasks.length ? "#34d399" : "shell.amberText"
                              }
                              fontFamily="mono"
                              fontSize="10px"
                              px="2"
                              rounded="full"
                            >
                              {subtaskPct}%
                            </Badge>
                          )}
                        </HStack>
                      </Flex>

                      {subtasks.length > 0 && (
                        <Box h="5px" bg="shell.card" rounded="full" overflow="hidden">
                          <Box
                            h="full"
                            w={`${subtaskPct}%`}
                            bg={subtaskDone === subtasks.length ? "#34d399" : "shell.amber"}
                            transition="width 0.2s ease"
                          />
                        </Box>
                      )}

                      <Stack gap="1.5">
                        {subtasks.map((sub) => (
                          <Flex
                            key={sub.id}
                            align="center"
                            gap="2.5"
                            px="3"
                            py="2"
                            rounded="10px"
                            bg="shell.card"
                            borderWidth="1px"
                            borderColor="shell.border"
                          >
                            <chakra.input
                              type="checkbox"
                              aria-label={`Hoàn thành công việc con ${sub.title}`}
                              checked={sub.done}
                              onChange={() =>
                                toggleSubtaskMutation.mutate({
                                  subtaskId: sub.id,
                                  done: !sub.done,
                                })
                              }
                              w="15px"
                              h="15px"
                              cursor="pointer"
                              flexShrink="0"
                            />
                            <Text
                              flex="1"
                              fontSize="13px"
                              color="shell.fg"
                              textDecoration={sub.done ? "line-through" : "none"}
                              opacity={sub.done ? 0.6 : 1}
                            >
                              {sub.title}
                            </Text>
                            <Button
                              size="xs"
                              variant="ghost"
                              color="shell.subtle"
                              _hover={{ color: "shell.unread" }}
                              aria-label={`Xóa công việc con ${sub.title}`}
                              onClick={() => deleteSubtaskMutation.mutate(sub.id)}
                            >
                              <ShellIcon name="close" size={14} />
                            </Button>
                          </Flex>
                        ))}
                      </Stack>

                      <chakra.form onSubmit={submitSubtask}>
                        <HStack gap="2">
                          <Input
                            {...subtaskForm.register("title")}
                            {...modalInputProps}
                            aria-label="Tiêu đề công việc con"
                            placeholder="Thêm công việc con (checklist)..."
                            h="36px"
                          />
                          <Button
                            type="submit"
                            size="sm"
                            {...modalOutlineButtonProps}
                            color="shell.amberText"
                            h="36px"
                            px="3.5"
                            disabled={addSubtaskMutation.isPending}
                          >
                            Thêm
                          </Button>
                        </HStack>
                      </chakra.form>
                    </Stack>

                    {/* Attachments section */}
                    <Stack gap="2.5">
                      <Flex align="center" justify="space-between" gap="2">
                        <Text {...modalSectionLabelProps}>
                          Tệp đính kèm ({attachments.length})
                        </Text>
                        <Box>
                          <chakra.input
                            ref={fileInputRef}
                            type="file"
                            aria-label="Chọn tệp đính kèm"
                            display="none"
                            onChange={handleFileSelect}
                          />
                          <Button
                            type="button"
                            size="xs"
                            {...modalOutlineButtonProps}
                            gap="1"
                            disabled={uploadAttachmentMutation.isPending}
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <ShellIcon name="attach_file" size={14} />
                            {uploadAttachmentMutation.isPending ? "Đang tải..." : "Đính kèm tệp"}
                          </Button>
                        </Box>
                      </Flex>

                      {uploadError && (
                        <Text fontSize="12px" color="shell.unread" role="alert">
                          {uploadError}
                        </Text>
                      )}

                      {attachments.length > 0 ? (
                        <Stack gap="2">
                          {attachments.map((att) => {
                            const href = tasksApi.attachmentUrl(att.url, token);
                            const isImg = att.contentType.startsWith("image/");
                            return (
                              <Flex
                                key={att.id}
                                align="center"
                                gap="3"
                                p="2.5"
                                rounded="10px"
                                bg="shell.card"
                                borderWidth="1px"
                                borderColor="shell.border"
                              >
                                {isImg ? (
                                  <chakra.img
                                    src={href}
                                    alt={att.filename}
                                    w="44px"
                                    h="44px"
                                    objectFit="cover"
                                    rounded="8px"
                                    borderWidth="1px"
                                    borderColor="shell.border"
                                    flexShrink="0"
                                  />
                                ) : (
                                  <Flex
                                    boxSize="10"
                                    rounded="8px"
                                    bg="shell.panel"
                                    borderWidth="1px"
                                    borderColor="shell.border"
                                    align="center"
                                    justify="center"
                                    color="shell.amberText"
                                    flexShrink="0"
                                  >
                                    <ShellIcon name="description" size={18} />
                                  </Flex>
                                )}
                                <Stack gap="0.5" flex="1" minW="0">
                                  <chakra.a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    fontSize="12.5px"
                                    fontWeight="600"
                                    color="shell.fg"
                                    _hover={{ color: "shell.amberText", textDecoration: "underline" }}
                                    truncate
                                  >
                                    {att.filename}
                                  </chakra.a>
                                  <Text fontSize="11px" color="shell.subtle" fontFamily="mono">
                                    {formatFileSize(att.size)} · {att.uploadedByName}
                                  </Text>
                                </Stack>
                                <Button
                                  size="xs"
                                  variant="ghost"
                                  color="shell.subtle"
                                  _hover={{ color: "shell.unread" }}
                                  aria-label={`Xóa tệp ${att.filename}`}
                                  onClick={() => deleteAttachmentMutation.mutate(att.id)}
                                >
                                  <ShellIcon name="delete_outline" size={16} />
                                </Button>
                              </Flex>
                            );
                          })}
                        </Stack>
                      ) : (
                        <Text fontSize="12px" color="shell.subtle">
                          Chưa có tệp đính kèm (hỗ trợ ảnh, PDF, tài liệu tối đa 10 MB).
                        </Text>
                      )}
                    </Stack>

                    {/* Tabbed Comments & Activity Timeline section */}
                    <Stack
                      gap="3"
                      pt="4"
                      borderTopWidth="1px"
                      borderColor="shell.border"
                    >
                      <HStack gap="2" role="tablist" aria-label="Bình luận và lịch sử">
                        <Button
                          type="button"
                          role="tab"
                          aria-selected={activeTab === "comments"}
                          size="xs"
                          variant="ghost"
                          rounded="8px"
                          px="3"
                          bg={activeTab === "comments" ? "shell.amberBg" : "transparent"}
                          color={activeTab === "comments" ? "shell.amberText" : "shell.muted"}
                          borderWidth="1px"
                          borderColor={
                            activeTab === "comments" ? "shell.amberBorder" : "transparent"
                          }
                          fontWeight="600"
                          onClick={() => setActiveTab("comments")}
                        >
                          Bình luận ({comments.length})
                        </Button>
                        <Button
                          type="button"
                          role="tab"
                          aria-selected={activeTab === "activity"}
                          size="xs"
                          variant="ghost"
                          rounded="8px"
                          px="3"
                          bg={activeTab === "activity" ? "shell.amberBg" : "transparent"}
                          color={activeTab === "activity" ? "shell.amberText" : "shell.muted"}
                          borderWidth="1px"
                          borderColor={
                            activeTab === "activity" ? "shell.amberBorder" : "transparent"
                          }
                          fontWeight="600"
                          onClick={() => setActiveTab("activity")}
                        >
                          Lịch sử hoạt động ({activities.length})
                        </Button>
                      </HStack>

                      {activeTab === "comments" ? (
                        <>
                          <Stack gap="2.5">
                            {comments.map((comment) => (
                              <Box
                                key={comment.id}
                                p="3.5"
                                rounded="12px"
                                bg="shell.card"
                                borderWidth="1px"
                                borderColor="shell.border"
                              >
                                <Flex justify="space-between" align="center" gap="2" mb="1.5">
                                  <HStack gap="2" minW="0">
                                    <Flex
                                      boxSize="5"
                                      rounded="full"
                                      bg="shell.amberBg"
                                      color="shell.amber"
                                      align="center"
                                      justify="center"
                                      fontSize="9px"
                                      fontWeight="700"
                                      flexShrink="0"
                                    >
                                      {comment.author_name.slice(0, 2).toUpperCase()}
                                    </Flex>
                                    <Text
                                      fontSize="12.5px"
                                      fontWeight="700"
                                      color="shell.amberText"
                                      truncate
                                    >
                                      {comment.author_name}
                                    </Text>
                                  </HStack>
                                  <Text
                                    fontSize="10.5px"
                                    fontFamily="mono"
                                    color="shell.subtle"
                                    flexShrink="0"
                                  >
                                    {comment.created_at.slice(0, 16).replace("T", " ")}
                                  </Text>
                                </Flex>
                                <Text fontSize="13px" lineHeight="1.55" whiteSpace="pre-wrap">
                                  {comment.content}
                                </Text>
                              </Box>
                            ))}
                            {comments.length === 0 && (
                              <Text fontSize="12.5px" color="shell.subtle" py="1">
                                Chưa có bình luận nào. Hãy bắt đầu thảo luận bên dưới.
                              </Text>
                            )}
                          </Stack>

                          <chakra.form onSubmit={submitComment}>
                            <HStack gap="2">
                              <Input
                                {...commentForm.register("content")}
                                {...modalInputProps}
                                aria-label="Nội dung bình luận"
                                placeholder="Viết bình luận trao đổi về công việc..."
                                h="38px"
                              />
                              <Button
                                type="submit"
                                {...modalPrimaryButtonProps}
                                h="38px"
                                px="4"
                                disabled={addCommentMutation.isPending}
                              >
                                Gửi
                              </Button>
                            </HStack>
                          </chakra.form>
                        </>
                      ) : (
                        <Stack gap="2" role="list" aria-label="Dòng thời gian hoạt động">
                          {activities.length === 0 ? (
                            <Text fontSize="12.5px" color="shell.subtle" py="1">
                              Chưa có hoạt động nào được ghi nhận.
                            </Text>
                          ) : (
                            activities.map((act) => (
                              <Flex
                                key={act.id}
                                role="listitem"
                                align="start"
                                gap="2.5"
                                p="2.5"
                                rounded="10px"
                                bg="shell.card"
                                borderWidth="1px"
                                borderColor="shell.border"
                              >
                                <Flex
                                  boxSize="6"
                                  rounded="full"
                                  bg="shell.panel"
                                  color="shell.amberText"
                                  align="center"
                                  justify="center"
                                  flexShrink="0"
                                  mt="0.5"
                                >
                                  <ShellIcon
                                    name={activityIconMap[act.action] ?? "history"}
                                    size={14}
                                  />
                                </Flex>
                                <Stack gap="0.5" flex="1" minW="0">
                                  <Text fontSize="12.5px" color="shell.fg">
                                    <Box as="span" fontWeight="700" color="shell.amberText">
                                      {act.actor_name}
                                    </Box>{" "}
                                    — {act.detail}
                                  </Text>
                                  <Text fontSize="10.5px" fontFamily="mono" color="shell.subtle">
                                    {act.created_at.slice(0, 16).replace("T", " ")}
                                  </Text>
                                </Stack>
                              </Flex>
                            ))
                          )}
                        </Stack>
                      )}
                    </Stack>
                  </Stack>
                </Dialog.Body>

                {/* Zone 3: Dedicated Footer Action Bar (destructive left, primary actions right) */}
                <Dialog.Footer
                  {...modalFooterProps}
                  justifyContent="space-between"
                  flexWrap="wrap"
                >
                  <Button
                    size="sm"
                    variant="ghost"
                    color="shell.unread"
                    rounded="10px"
                    gap="1.5"
                    _hover={{ bg: "#ef44441f", color: "#fca5a5" }}
                    _focusVisible={{
                      outline: "2px solid",
                      outlineColor: "shell.unread",
                      outlineOffset: "2px",
                      bg: "#ef44441f",
                    }}
                    onClick={() => onDelete(task.id)}
                  >
                    <ShellIcon name="delete" size={16} />
                    Xóa thẻ
                  </Button>

                  <HStack gap="2" flexWrap="wrap">
                    <Button
                      size="sm"
                      {...modalOutlineButtonProps}
                      color="shell.amberText"
                      gap="1.5"
                      onClick={() => onEdit(task)}
                    >
                      <ShellIcon name="edit" size={16} />
                      Chỉnh sửa
                    </Button>
                    <Button
                      size="sm"
                      {...(task.isCompleted
                        ? modalOutlineButtonProps
                        : modalPrimaryButtonProps)}
                      gap="1.5"
                      onClick={() => onToggleComplete(task)}
                    >
                      <ShellIcon
                        name={task.isCompleted ? "undo" : "check_circle"}
                        size={16}
                      />
                      {task.isCompleted ? "Mở lại công việc" : "Đánh dấu hoàn thành"}
                    </Button>
                  </HStack>
                </Dialog.Footer>

                <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
                  <CloseButton {...modalCloseButtonProps} aria-label="Đóng chi tiết" />
                </Dialog.CloseTrigger>
              </>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
