// RHF + Zod modal for creating a new project chat channel.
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
import { useForm } from "react-hook-form";
import { z } from "zod";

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
        <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="16px"
            maxW="420px"
            w="full"
            p="5"
          >
            <Dialog.Header p="0" mb="4">
              <Dialog.Title fontSize="15px" fontWeight="700">
                Tạo kênh chat mới
              </Dialog.Title>
            </Dialog.Header>
            <chakra.form onSubmit={submit} noValidate>
              <Stack gap="3.5">
                <Field.Root invalid={Boolean(errors.name)}>
                  <Field.Label fontSize="12px">Tên kênh</Field.Label>
                  <Input
                    {...register("name")}
                    placeholder="ví dụ: backend-api"
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    rounded="10px"
                  />
                  <Field.ErrorText>{errors.name?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="12px">Mô tả chủ đề</Field.Label>
                  <Input
                    {...register("description")}
                    placeholder="Trao đổi về tích hợp API và kiểm thử..."
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    rounded="10px"
                  />
                </Field.Root>
                <HStack justify="end" gap="2" pt="2">
                  <Button variant="ghost" onClick={onClose}>
                    Hủy bỏ
                  </Button>
                  <Button
                    type="submit"
                    bg="shell.amber"
                    color="shell.canvas"
                    disabled={isSubmitting}
                  >
                    Tạo kênh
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
