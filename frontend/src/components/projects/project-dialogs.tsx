// Accessible Stitch creation/editing and deletion dialogs for session-only data.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  Grid,
  HStack,
  Input,
  Portal,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import type { ProjectSummary } from "@/app/types";
import { useWorkspace } from "@/app/workspace-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import {
  catalogButton,
  catalogPanel,
  catalogVariables,
} from "./catalog-styles";

import {
  modalBackdropProps,
  modalBodyProps,
  modalCloseButtonProps,
  modalContentProps,
  modalFieldLabelProps,
  modalFooterProps,
  modalGhostButtonProps,
  modalHeaderProps,
  modalPrimaryButtonProps,
} from "@/components/ui/app-modal";
import { DatePicker } from "@/components/ui/date-time-picker";
const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập tên dự án")
    .max(100, "Tên dự án tối đa 100 ký tự"),
  description: z.string().trim().max(500, "Mô tả tối đa 500 ký tự"),
  deadline: z.string(),
  tag: z.string().trim().max(60, "Nhãn tối đa 60 ký tự"),
});
type ProjectFields = z.infer<typeof projectSchema>;
const fieldStyle = {
  focusRingColor: "shell.amber",
  _focus: { borderColor: "shell.amber" },
  bg: "shell.card",
  borderColor: "shell.border",
  color: "shell.fg",
  rounded: "12px",
  fontSize: "12px",
  h: "40px",
  px: "3.5",
  _placeholder: { color: "shell.subtle" },
} as const;

export function ProjectFormDialog({
  open,
  project,
  onClose,
  onSaved,
}: {
  open: boolean;
  project?: ProjectSummary;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { saveProject } = useWorkspace();
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProjectFields>();
  useEffect(() => {
    if (open) {
      reset({
        name: project?.name ?? "",
        description: project?.description ?? "",
        deadline: "",
        tag: project?.tag ?? "",
      });
    }
  }, [open, project, reset]);

  // Zod trims fields before persisting to Backend API and updating TanStack Query store.
  const submit = handleSubmit(async (values) => {
    setSubmitError("");
    const parsed = projectSchema.safeParse(values);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) =>
        setError(
          issue.path[0] as keyof ProjectFields,
          { message: issue.message },
          { shouldFocus: true },
        ),
      );
      return;
    }
    const data = parsed.data;
    setSaving(true);
    try {
      await saveProject(
        {
          ...(project ?? {
            id: `project-${crypto.randomUUID()}`,
            code: data.name.slice(0, 2).toUpperCase(),
            memberCount: 1,
            status: "active",
            statusLabel: "Đang hoạt động",
            progress: 0,
            completedTasks: 0,
            totalTasks: 0,
            channel: "#general",
            accent: "amber",
            avatars: [],
          }),
          name: data.name,
          description: data.description,
          tag: data.tag || "HK2 - 2024",
          deadline: data.deadline || project?.deadline || "Chưa đặt hạn chót",
        },
        Boolean(project),
      );
      onClose();
      onSaved(
        project ? "Đã cập nhật dự án thành công." : "Đã khởi tạo dự án mới thành công.",
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Không thể lưu dự án.");
    } finally {
      setSaving(false);
    }
  });
  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open }) => {
        if (!open) {
          setSubmitError("");
          onClose();
        }
      }}
      placement="center"
      initialFocusEl={() => document.getElementById("project-name")}
    >
      <Portal>
        <Dialog.Backdrop {...modalBackdropProps} />
        <Dialog.Positioner p="4">
          <Dialog.Content
            {...modalContentProps}
            css={catalogVariables}
            maxW="520px"
          >
            <form onSubmit={submit} noValidate>
              <Dialog.Header {...modalHeaderProps}>
                <HStack gap="3" pe="8">
                  <Box
                    bg="shell.amberBg"
                    color="shell.amber"
                    borderWidth="1px"
                    borderColor="shell.amberBorder"
                    rounded="10px"
                    p="2"
                    display="flex"
                    flexShrink="0"
                  >
                    <ShellIcon name="create_new_folder" size={18} />
                  </Box>
                  <Box>
                    <Dialog.Title
                      fontSize="16px"
                      fontFamily="'Plus Jakarta Sans Variable', sans-serif"
                      fontWeight="700"
                    >
                      {project ? "Chỉnh sửa dự án" : "Khởi tạo dự án mới"}
                    </Dialog.Title>
                    <Dialog.Description fontSize="12px" color="shell.muted">
                      Tạo không gian làm việc độc lập với Bảng việc, Chat và Lịch
                      trình riêng
                    </Dialog.Description>
                  </Box>
                </HStack>
              </Dialog.Header>
              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Field.Root invalid={!!errors.name} required>
                    {submitError && (
                      <Text role="alert" fontSize="12px" color="shell.unread" mb="2">
                        {submitError}
                      </Text>
                    )}
                    <Field.Label htmlFor="project-name" {...modalFieldLabelProps}>
                      Tên dự án <Field.RequiredIndicator color="shell.unread" />
                    </Field.Label>
                    <Input
                      id="project-name"
                      {...register("name")}
                      {...fieldStyle}
                      placeholder="Ví dụ: Đồ án Phân tích Dữ liệu BigData"
                    />
                    <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root invalid={!!errors.description}>
                    <Field.Label htmlFor="project-description" {...modalFieldLabelProps}>
                      Mô tả tóm tắt
                    </Field.Label>
                    <Textarea
                      id="project-description"
                      {...register("description")}
                      {...fieldStyle}
                      h="auto"
                      rows={2}
                      py="2"
                      placeholder="Mục tiêu dự án, công nghệ sử dụng và phạm vi đồ án..."
                    />
                    <Field.ErrorText>
                      {errors.description?.message}
                    </Field.ErrorText>
                  </Field.Root>
                  <Grid
                    templateColumns={{ base: "1fr", sm: "1fr 1fr" }}
                    gap="3"
                  >
                    <Field.Root>
                      <Field.Label htmlFor="project-deadline" {...modalFieldLabelProps}>
                        Hạn chót (Deadline)
                      </Field.Label>
                      <Controller
                        name="deadline"
                        control={control}
                        render={({ field }) => (
                          <DatePicker
                            id="project-deadline"
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            h="40px"
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root invalid={!!errors.tag}>
                      <Field.Label htmlFor="project-tag" {...modalFieldLabelProps}>
                        Nhãn / Học kỳ
                      </Field.Label>
                      <Input
                        id="project-tag"
                        {...register("tag")}
                        {...fieldStyle}
                        placeholder="HK2 - 2024"
                      />
                      <Field.ErrorText>{errors.tag?.message}</Field.ErrorText>
                    </Field.Root>
                  </Grid>
                </Stack>
              </Dialog.Body>
              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button type="button" {...modalGhostButtonProps} onClick={onClose}>
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  {...modalPrimaryButtonProps}
                  gap="1.5"
                  disabled={saving}
                >
                  <ShellIcon name="check" size={14} />
                  {project ? "Lưu thay đổi" : "Khởi tạo dự án"}
                </Button>
              </Dialog.Footer>
            </form>
            <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
              <CloseButton
                {...modalCloseButtonProps}
                aria-label="Đóng biểu mẫu dự án"
              />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export function DeleteProjectDialog({
  project,
  onClose,
  onDeleted,
}: {
  project?: ProjectSummary;
  onClose: () => void;
  onDeleted: (message: string) => void;
}) {
  const { deleteProject } = useWorkspace();
  const [deleteError, setDeleteError] = useState("");
  const [deletingNow, setDeletingNow] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root
      role="alertdialog"
      open={!!project}
      onOpenChange={({ open }) => {
        if (!open) {
          setDeleteError("");
          onClose();
        }
      }}
      placement="center"
      initialFocusEl={() => cancelRef.current}
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            {...catalogPanel}
            css={catalogVariables}
            color="shell.fg"
            fontFamily="'Inter Variable', sans-serif"
            maxW="448px"
            p="5"
            gap="4"
          >
            <HStack align="start" gap="3.5">
              <Box
                boxSize="11"
                rounded="16px"
                bg="#ef444426"
                color="shell.unread"
                borderWidth="1px"
                borderColor="#ef44444d"
                display="flex"
                alignItems="center"
                justifyContent="center"
                flexShrink="0"
              >
                <ShellIcon name="warning" size={24} />
              </Box>
              <Stack gap="1.5">
                <Dialog.Title
                  fontSize="16px"
                  fontWeight="700"
                  fontFamily="'Plus Jakarta Sans Variable', sans-serif"
                >
                  Xác nhận xóa dự án vĩnh viễn?
                </Dialog.Title>
                <Dialog.Description
                  fontSize="12px"
                  lineHeight="19.5px"
                  color="shell.muted"
                >
                  Bạn đang yêu cầu xóa dự án{" "}
                  <Text as="span" color="shell.unread" fontWeight="700">
                    {project?.name}
                  </Text>
                  . Toàn bộ task, bảng Kanban, kênh chat và lịch trình riêng của
                  dự án này sẽ bị xóa vĩnh viễn và không thể khôi phục.
                </Dialog.Description>
              </Stack>
            </HStack>
            <HStack
              p="3"
              bg="shell.card"
              rounded="12px"
              borderWidth="1px"
              borderColor="shell.border"
              gap="2"
              fontSize="11px"
              color="shell.muted"
            >
              <Box color="shell.amber" display="flex">
                <ShellIcon name="info" size={16} />
              </Box>
              <Text>
                Gợi ý: Bạn có thể chọn "Lưu trữ" để bảo tồn dữ liệu báo cáo nếu
                cần.
              </Text>
            </HStack>
            {deleteError && (
              <Text role="alert" fontSize="12px" color="shell.unread">
                {deleteError}
              </Text>
            )}
            <HStack justify="end" pt="2" gap="2.5">
              <Button ref={cancelRef} {...catalogButton} onClick={onClose}>
                Hủy bỏ
              </Button>
              <Button
                {...catalogButton}
                bg="#dc2626"
                color="white"
                borderWidth="0"
                _hover={{ bg: "#ef4444" }}
                disabled={deletingNow}
                onClick={async () => {
                  if (!project) return;
                  setDeleteError("");
                  setDeletingNow(true);
                  try {
                    await deleteProject(project.id);
                    onClose();
                    onDeleted("Đã xóa dự án thành công.");
                  } catch (err) {
                    setDeleteError(
                      err instanceof Error
                        ? err.message
                        : "Không có quyền xóa dự án này.",
                    );
                  } finally {
                    setDeletingNow(false);
                  }
                }}
              >
                <ShellIcon name="delete_forever" size={14} />
                Xóa vĩnh viễn
              </Button>
            </HStack>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
