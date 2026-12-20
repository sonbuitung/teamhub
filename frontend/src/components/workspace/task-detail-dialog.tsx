// Task detail dialog showing metadata, completion toggle, edit/delete actions, and live comments feed.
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
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { tasksApi } from "@/lib/api";
import type { KanbanColumn, TaskItem } from "@/lib/api-types";

const priorityMeta = {
  high: { label: "Ưu tiên cao", bg: "#ef444426", color: "#f87171" },
  medium: { label: "Trung bình", bg: "shell.amberBg", color: "shell.amberText" },
  low: { label: "Thấp", bg: "#0ea5e926", color: "#38bdf8" },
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
        <Dialog.Backdrop bg="#0b0f17cc" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="16px"
            maxW="600px"
            w="full"
            overflow="hidden"
            fontFamily="'Inter Variable', sans-serif"
          >
            {task && (
              <>
                <Dialog.Header
                  px="6"
                  py="4"
                  bg="shell.card"
                  borderBottomWidth="1px"
                  borderColor="shell.border"
                >
                  <Stack gap="2" pe="8">
                    <HStack gap="2" flexWrap="wrap">
                      <Badge bg={pStyle.bg} color={pStyle.color} fontSize="10px">
                        {pStyle.label}
                      </Badge>
                      <Badge
                        bg="shell.panel"
                        color="shell.muted"
                        borderWidth="1px"
                        borderColor="shell.border"
                        fontSize="10px"
                      >
                        {colTitle}
                      </Badge>
                      {task.isCompleted && (
                        <Badge bg="#10b98126" color="#34d399" fontSize="10px">
                          Đã hoàn thành
                        </Badge>
                      )}
                    </HStack>
                    <Dialog.Title fontSize="17px" fontWeight="700">
                      {task.title}
                    </Dialog.Title>
                  </Stack>
                </Dialog.Header>

                <Dialog.Body px="6" py="5" maxH="68vh" overflowY="auto">
                  <Stack gap="5">
                    <Box>
                      <Text
                        fontSize="11px"
                        color="shell.subtle"
                        textTransform="uppercase"
                        fontWeight="600"
                        mb="1.5"
                      >
                        Mô tả công việc
                      </Text>
                      <Text fontSize="13px" whiteSpace="pre-wrap" color="shell.fg">
                        {task.description || "Chưa có mô tả chi tiết."}
                      </Text>
                    </Box>

                    <Flex
                      gap="4"
                      flexWrap="wrap"
                      p="3.5"
                      rounded="12px"
                      bg="shell.card"
                      borderWidth="1px"
                      borderColor="shell.border"
                      fontSize="12px"
                    >
                      <Box>
                        <Text color="shell.subtle" fontSize="10px" textTransform="uppercase">
                          Người thực hiện
                        </Text>
                        <Text fontWeight="600" mt="0.5">
                          {task.assignee}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="shell.subtle" fontSize="10px" textTransform="uppercase">
                          Hạn chót
                        </Text>
                        <Text fontFamily="mono" color="shell.amberText" mt="0.5">
                          {task.deadline}
                        </Text>
                      </Box>
                      {task.labels.length > 0 && (
                        <Box>
                          <Text color="shell.subtle" fontSize="10px" textTransform="uppercase">
                            Nhãn
                          </Text>
                          <HStack gap="1.5" mt="1" flexWrap="wrap">
                            {task.labels.map((lbl) => (
                              <Badge
                                key={lbl}
                                bg="shell.panel"
                                color="shell.fg"
                                borderWidth="1px"
                                borderColor="shell.border"
                                fontSize="10px"
                              >
                                {lbl}
                              </Badge>
                            ))}
                          </HStack>
                        </Box>
                      )}
                    </Flex>

                    <HStack gap="2" flexWrap="wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        bg="shell.card"
                        borderColor="shell.border"
                        color="shell.fg"
                        gap="1.5"
                        onClick={() => onToggleComplete(task)}
                      >
                        <ShellIcon
                          name={task.isCompleted ? "undo" : "check_circle"}
                          size={16}
                        />
                        {task.isCompleted ? "Mở lại công việc" : "Đánh dấu hoàn thành"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        bg="shell.card"
                        borderColor="shell.border"
                        color="shell.amberText"
                        gap="1.5"
                        onClick={() => onEdit(task)}
                      >
                        <ShellIcon name="edit" size={16} />
                        Chỉnh sửa
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        color="shell.unread"
                        gap="1.5"
                        onClick={() => onDelete(task.id)}
                      >
                        <ShellIcon name="delete" size={16} />
                        Xóa thẻ
                      </Button>
                    </HStack>

                    <Stack
                      gap="3"
                      pt="4"
                      borderTopWidth="1px"
                      borderColor="shell.border"
                    >
                      <Text fontSize="12px" fontWeight="700" color="shell.fg">
                        Bình luận ({commentsQuery.data?.length ?? 0})
                      </Text>

                      <Stack gap="2.5">
                        {(commentsQuery.data ?? []).map((comment) => (
                          <Box
                            key={comment.id}
                            p="3"
                            rounded="12px"
                            bg="shell.card"
                            borderWidth="1px"
                            borderColor="shell.border"
                          >
                            <Flex justify="space-between" align="baseline" mb="1">
                              <Text fontSize="12px" fontWeight="700" color="shell.amberText">
                                {comment.author_name}
                              </Text>
                              <Text fontSize="10px" fontFamily="mono" color="shell.subtle">
                                {comment.created_at.slice(0, 16).replace("T", " ")}
                              </Text>
                            </Flex>
                            <Text fontSize="13px" whiteSpace="pre-wrap">
                              {comment.content}
                            </Text>
                          </Box>
                        ))}
                        {(commentsQuery.data?.length ?? 0) === 0 && (
                          <Text fontSize="12px" color="shell.muted">
                            Chưa có bình luận nào. Hãy bắt đầu thảo luận bên dưới.
                          </Text>
                        )}
                      </Stack>

                      <chakra.form onSubmit={submitComment}>
                        <HStack gap="2">
                          <Input
                            {...commentForm.register("content")}
                            aria-label="Nội dung bình luận"
                            placeholder="Viết bình luận trao đổi về công việc..."
                            bg="shell.card"
                            borderColor="shell.border"
                            color="shell.fg"
                            rounded="10px"
                            fontSize="13px"
                          />
                          <Button
                            type="submit"
                            bg="shell.amber"
                            color="shell.canvas"
                            fontWeight="700"
                            rounded="10px"
                            disabled={addCommentMutation.isPending}
                          >
                            Gửi
                          </Button>
                        </HStack>
                      </chakra.form>
                    </Stack>
                  </Stack>
                </Dialog.Body>

                <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
                  <CloseButton aria-label="Đóng chi tiết" />
                </Dialog.CloseTrigger>
              </>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
