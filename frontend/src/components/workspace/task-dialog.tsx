// Task creation and editing modal using React Hook Form + Zod with live project columns and members.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  Flex,
  Grid,
  Input,
  Portal,
  Text,
  Textarea,
  chakra,
} from "@chakra-ui/react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { DatePicker } from "@/components/ui/date-time-picker";
import { SelectInput } from "@/components/ui/select-input";
import type {
  KanbanColumn,
  ProjectMember,
  TaskItem,
  TaskPriority,
} from "@/lib/api-types";

const schema = z.object({
  title: z.string().trim().min(1, "Nhập tiêu đề công việc"),
  description: z.string(),
  column: z.coerce.number().min(0),
  priority: z.enum(["low", "medium", "high"]),
  assignee: z.string().min(1),
  deadline: z.string(),
  labelsText: z.string(),
});

export interface NewTask {
  id: string;
  title: string;
  description: string;
  column: number;
  priority: TaskPriority;
  assignee: string;
  assigneeId?: string | null;
  deadline: string;
  labels: string[];
}

const controlStyle = {
  bg: "shell.card",
  borderColor: "shell.border",
  color: "shell.fg",
  rounded: "lg",
  fontSize: "13px",
  _focusVisible: { borderColor: "shell.amber", outlineColor: "shell.amber" },
};

const DEFAULT_COLUMNS = [
  { value: "0", label: "Cần làm (To Do)" },
  { value: "1", label: "Đang thực hiện (In Progress)" },
  { value: "2", label: "Review & QA" },
  { value: "3", label: "Hoàn thành (Done)" },
];

const DEFAULT_ASSIGNEES = [
  "Hoàng Long",
  "Lê Minh Triết (Lead)",
  "Phạm Anh Tuấn",
  "Lã Thanh Tùng",
  "Dương Tuấn Phi",
];

export function TaskDialog({
  open,
  onClose,
  onCreate,
  initialColumn = 0,
  initialTask,
  columns,
  members,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (task: NewTask) => void | Promise<void>;
  initialColumn?: number;
  initialTask?: TaskItem | null;
  columns?: KanbanColumn[];
  members?: ProjectMember[];
}) {
  const columnOptions = columns?.length
    ? columns.map((c) => ({ value: String(c.position), label: c.title }))
    : DEFAULT_COLUMNS;

  const memberOptions = members?.length
    ? members.map((m) => ({ value: m.fullName, label: m.fullName }))
    : DEFAULT_ASSIGNEES.map((name) => ({ value: name, label: name }));

  const {
    register,
    control: formControl,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      title: initialTask?.title ?? "",
      description: initialTask?.description ?? "",
      column: String(initialTask?.column ?? initialColumn),
      priority: (initialTask?.priority ?? "medium") as TaskPriority,
      assignee: initialTask?.assignee ?? memberOptions[0]?.value ?? "Hoàng Long",
      deadline: initialTask?.deadline ?? "2024-05-28",
      labelsText: initialTask?.labels?.join(", ") ?? "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: initialTask?.title ?? "",
        description: initialTask?.description ?? "",
        column: String(initialTask?.column ?? initialColumn),
        priority: (initialTask?.priority ?? "medium") as TaskPriority,
        assignee: initialTask?.assignee ?? memberOptions[0]?.value ?? "Hoàng Long",
        deadline: initialTask?.deadline ?? "2024-05-28",
        labelsText: initialTask?.labels?.join(", ") ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTask, initialColumn, reset]);

  const submit = handleSubmit(async (values) => {
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      setError("title", { message: parsed.error.issues[0].message });
      return;
    }
    const matchedMember = members?.find(
      (m) => m.fullName === parsed.data.assignee,
    );
    const labels = parsed.data.labelsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    await onCreate({
      id: initialTask?.id ?? crypto.randomUUID(),
      title: parsed.data.title,
      description: parsed.data.description,
      column: parsed.data.column,
      priority: parsed.data.priority,
      assignee: parsed.data.assignee,
      assigneeId: matchedMember?.userId ?? initialTask?.assigneeId ?? null,
      deadline: parsed.data.deadline || "2024-05-28",
      labels,
    });
    reset();
    onClose();
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (!next) onClose();
      }}
      size="lg"
    >
      <Portal>
        <Dialog.Backdrop bg="#0b0f17cc" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            border="1px solid"
            borderColor="shell.border"
            rounded="16px"
            maxW="576px"
            w="full"
            fontFamily="'Inter Variable', sans-serif"
            overflow="hidden"
          >
            <chakra.form onSubmit={submit} noValidate>
              <Dialog.Header
                px="8"
                py="3"
                bg="shell.card"
                borderBottom="1px solid"
                borderColor="shell.border"
              >
                <Dialog.Title fontSize="14px" fontWeight="700">
                  <Box as="span" color="shell.amber" mr="2" aria-hidden="true">
                    ●
                  </Box>
                  {initialTask ? "Chỉnh sửa công việc" : "Thêm công việc mới"}
                </Dialog.Title>
              </Dialog.Header>
              <Dialog.Body p="8">
                <Flex direction="column" gap="3">
                  <Field.Root invalid={Boolean(errors.title)}>
                    <Field.Label srOnly>Tiêu đề công việc</Field.Label>
                    <Input
                      {...register("title")}
                      {...controlStyle}
                      placeholder="Tiêu đề công việc (ví dụ: Tích hợp thông báo đẩy Firebase)..."
                      fontWeight="600"
                    />
                    <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label srOnly>Mô tả chi tiết</Field.Label>
                    <Textarea
                      {...register("description")}
                      {...controlStyle}
                      placeholder="Mô tả chi tiết mục tiêu, tiêu chí nghiệm thu, ghi chú kỹ thuật..."
                      rows={3}
                      resize="none"
                    />
                  </Field.Root>
                  <Grid
                    templateColumns={{ base: "1fr", sm: "repeat(2, minmax(0, 1fr))" }}
                    gap="3"
                    pt="1"
                  >
                    <Field.Root>
                      <Field.Label
                        fontSize="11px"
                        color="shell.muted"
                        textTransform="uppercase"
                      >
                        Cột bảng
                      </Field.Label>
                      <Controller
                        name="column"
                        control={formControl}
                        render={({ field }) => (
                          <SelectInput
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            options={columnOptions}
                            {...controlStyle}
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label
                        fontSize="11px"
                        color="shell.muted"
                        textTransform="uppercase"
                      >
                        Mức độ ưu tiên
                      </Field.Label>
                      <Controller
                        name="priority"
                        control={formControl}
                        render={({ field }) => (
                          <SelectInput
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={(v) => field.onChange(v as TaskPriority)}
                            options={[
                              {
                                value: "high",
                                label: "Ưu tiên cao (Khẩn cấp)",
                              },
                              { value: "medium", label: "Bình thường" },
                              { value: "low", label: "Thấp" },
                            ]}
                            {...controlStyle}
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label
                        fontSize="11px"
                        color="shell.muted"
                        textTransform="uppercase"
                      >
                        Người thực hiện
                      </Field.Label>
                      <Controller
                        name="assignee"
                        control={formControl}
                        render={({ field }) => (
                          <SelectInput
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            options={memberOptions}
                            {...controlStyle}
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label
                        fontSize="11px"
                        color="shell.muted"
                        textTransform="uppercase"
                      >
                        Thời hạn (Deadline)
                      </Field.Label>
                      <Controller
                        name="deadline"
                        control={formControl}
                        render={({ field }) => (
                          <DatePicker
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            {...controlStyle}
                          />
                        )}
                      />
                    </Field.Root>
                  </Grid>
                  <Field.Root>
                    <Field.Label
                      fontSize="11px"
                      color="shell.muted"
                      textTransform="uppercase"
                    >
                      Nhãn (phân tách bằng dấu phẩy)
                    </Field.Label>
                    <Input
                      {...register("labelsText")}
                      {...controlStyle}
                      placeholder="Backend, Auth, Sprint 4"
                    />
                  </Field.Root>
                </Flex>
              </Dialog.Body>
              <Dialog.Footer
                px="8"
                py="3"
                bg="shell.card"
                borderTop="1px solid"
                borderColor="shell.border"
                justifyContent="space-between"
                flexWrap="wrap"
              >
                <Text fontSize="11px" color="shell.muted">
                  Đồng bộ thời gian thực qua WebSocket
                </Text>
                <Flex gap="2">
                  <Button
                    type="button"
                    variant="ghost"
                    color="shell.muted"
                    fontSize="13px"
                    onClick={onClose}
                  >
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    bg="shell.amber"
                    color="shell.canvas"
                    fontSize="13px"
                    fontWeight="700"
                    gap="1"
                    disabled={isSubmitting}
                  >
                    <ShellIcon name={initialTask ? "save" : "add"} size={14} />
                    {initialTask ? "Lưu thay đổi" : "Tạo thẻ"}
                  </Button>
                </Flex>
              </Dialog.Footer>
            </chakra.form>
            <Dialog.CloseTrigger asChild top="2" right="3">
              <CloseButton aria-label="Đóng tạo công việc" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
