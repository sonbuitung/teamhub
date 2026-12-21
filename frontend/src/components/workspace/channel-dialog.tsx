// RHF + Zod modal for creating a new project chat channel with shared 3-zone hierarchy.
import {
  Button,
  CloseButton,
  Dialog,
  Field,
  Input,
  Portal,
  Stack,
  chakra,
} from "@chakra-ui/react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  modalBackdropProps,
  modalBodyProps,
  modalCloseButtonProps,
  modalContentProps,
  modalFieldLabelProps,
  modalFooterProps,
  modalGhostButtonProps,
  modalHeaderProps,
  modalInputProps,
  modalPrimaryButtonProps,
} from "@/components/ui/app-modal";

const channelSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tên kênh tối thiểu 2 ký tự")
    .max(50, "Tên kênh tối đa 50 ký tự"),
  description: z.string().trim().max(200),
});

export function ChannelDialog({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (values: { name: string; description: string }) => void | Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { name: "", description: "" } });

  const submit = handleSubmit(async (values) => {
    const parsed = channelSchema.safeParse(values);
    if (!parsed.success) {
      setError("name", { message: parsed.error.issues[0].message });
      return;
    }
    const slug = parsed.data.name
      .toLowerCase()
      .replace(/^#+/, "")
      .replace(/\s+/g, "-");
    await onCreate({ name: slug, description: parsed.data.description });
    reset();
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
        <Dialog.Backdrop {...modalBackdropProps} />
        <Dialog.Positioner p="4">
          <Dialog.Content {...modalContentProps} maxW="440px">
            <chakra.form onSubmit={submit} noValidate>
              <Dialog.Header {...modalHeaderProps}>
                <Dialog.Title fontSize="16px" fontWeight="700" pe="8">
                  Tạo kênh chat mới
                </Dialog.Title>
              </Dialog.Header>

              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Field.Root invalid={Boolean(errors.name)}>
                    <Field.Label {...modalFieldLabelProps}>Tên kênh</Field.Label>
                    <Input
                      {...register("name")}
                      {...modalInputProps}
                      h="38px"
                      placeholder="ví dụ: backend-api"
                    />
                    <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label {...modalFieldLabelProps}>
                      Mô tả chủ đề
                    </Field.Label>
                    <Input
                      {...register("description")}
                      {...modalInputProps}
                      h="38px"
                      placeholder="Trao đổi về tích hợp API và kiểm thử..."
                    />
                  </Field.Root>
                </Stack>
              </Dialog.Body>

              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button type="button" {...modalGhostButtonProps} onClick={onClose}>
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  {...modalPrimaryButtonProps}
                  disabled={isSubmitting}
                >
                  Tạo kênh
                </Button>
              </Dialog.Footer>
            </chakra.form>

            <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
              <CloseButton {...modalCloseButtonProps} aria-label="Đóng" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
