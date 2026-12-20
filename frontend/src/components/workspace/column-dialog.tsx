// RHF + Zod modal for adding or renaming a customizable Kanban column.
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  Input,
  Portal,
  Stack,
  chakra,
} from "@chakra-ui/react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { SelectInput } from "@/components/ui/select-input";
import type { KanbanColumn } from "@/lib/api-types";

const colSchema = z.object({
  title: z.string().trim().min(1, "Nhập tên cột trạng thái").max(60),
  accentColor: z.enum(["amber", "sky", "purple", "emerald"]),
});

export function ColumnDialog({
  open,
  column,
  onClose,
  onSave,
}: {
  open: boolean;
  column?: KanbanColumn | null;
  onClose: () => void;
  onSave: (values: { title: string; accentColor: string }) => void | Promise<void>;
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: column?.title ?? "",
      accentColor: (column?.accent_color ?? "amber") as
        | "amber"
        | "sky"
        | "purple"
        | "emerald",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: column?.title ?? "",
        accentColor: (column?.accent_color ?? "amber") as
          | "amber"
          | "sky"
          | "purple"
          | "emerald",
      });
    }
  }, [open, column, reset]);

  const submit = handleSubmit(async (values) => {
    const parsed = colSchema.safeParse(values);
    if (!parsed.success) {
      setError("title", { message: parsed.error.issues[0].message });
      return;
    }
    await onSave(parsed.data);
    onClose();
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (!next) onClose();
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
            maxW="400px"
            w="full"
            p="5"
          >
            <Dialog.Header p="0" mb="4">
              <Dialog.Title fontSize="15px" fontWeight="700">
                {column ? "Đổi tên cột Kanban" : "Thêm cột trạng thái mới"}
              </Dialog.Title>
            </Dialog.Header>
            <chakra.form onSubmit={submit} noValidate>
              <Stack gap="3.5">
                <Field.Root invalid={Boolean(errors.title)}>
                  <Field.Label fontSize="12px">Tên cột</Field.Label>
                  <Input
                    {...register("title")}
                    placeholder="Ví dụ: Kiểm thử UAT"
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    rounded="10px"
                  />
                  <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="12px">Màu nhấn</Field.Label>
                  <Controller
                    name="accentColor"
                    control={control}
                    render={({ field }) => (
                      <SelectInput
                        value={field.value}
                        onValueChange={(v) =>
                          field.onChange(v as "amber" | "sky" | "purple" | "emerald")
                        }
                        options={[
                          { value: "amber", label: "Hổ phách (Amber)" },
                          { value: "sky", label: "Xanh dương (Sky)" },
                          { value: "purple", label: "Tím (Purple)" },
                          { value: "emerald", label: "Xanh ngọc (Emerald)" },
                        ]}
                      />
                    )}
                  />
                </Field.Root>
                <HStack justify="end" gap="2" pt="2">
                  <Button variant="ghost" onClick={onClose}>
                    Hủy bỏ
                  </Button>
                  <Button type="submit" bg="shell.amber" color="shell.canvas">
                    Lưu cột
                  </Button>
                </HStack>
              </Stack>
            </chakra.form>
            <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
              <CloseButton aria-label="Đóng" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
