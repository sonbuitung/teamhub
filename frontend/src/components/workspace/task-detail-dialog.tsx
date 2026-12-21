// Task detail modal with clear 3-zone hierarchy: Header (badges + title), Body (metadata grid, description, comments), and Footer actions.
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
import { useForm } from "react-hook-form";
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
  const queryClient = useQueryClient();
  const commentForm = useForm({ defaultValues: { content: "" } });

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
      void queryClient.invalidateQueries({
        queryKey: ["tasks-board", projectId],
      });
    },
  });

  const submitComment = commentForm.handleSubmit(({ content }) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    addCommentMutation.mutate(trimmed);
  });

  const colTitle =
    columns.find((c) => c.position === task?.column)?.title ?? `Cột ${task?.column ?? 0}`;
  const pStyle = task ? priorityMeta[task.priority] : priorityMeta.medium;
  const comments = commentsQuery.data ?? [];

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

                    {/* Comments section */}
                    <Stack
                      gap="3"
                      pt="4"
                      borderTopWidth="1px"
                      borderColor="shell.border"
                    >
                      <Flex align="center" justify="space-between">
                        <Text {...modalSectionLabelProps}>
                          Bình luận ({comments.length})
                        </Text>
                      </Flex>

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
