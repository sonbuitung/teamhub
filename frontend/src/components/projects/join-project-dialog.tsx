// RHF + Zod modal allowing users to join a project by invitation code.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  HStack,
  Input,
  Portal,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { catalogButton, catalogPanel, catalogPrimary } from "./catalog-styles";

const joinSchema = z.object({
  inviteCode: z.string().trim().min(3, "Nhập mã mời dự án hợp lệ"),
});

export function JoinProjectDialog({
  open,
  onClose,
  onJoined,
}: {
  open: boolean;
  onClose: () => void;
  onJoined: (message: string) => void;
}) {
  const { t } = useI18n();
  const { joinProject } = useWorkspace();
  const navigate = useNavigate();
  const [errorText, setErrorText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { inviteCode: "" } });

  const submit = handleSubmit(async (values) => {
    setErrorText("");
    const parsed = joinSchema.safeParse(values);
    if (!parsed.success) {
      setError("inviteCode", { message: parsed.error.issues[0].message });
      return;
    }
    setSubmitting(true);
    try {
      const joined = await joinProject(parsed.data.inviteCode);
      reset();
      onClose();
      onJoined(`Đã tham gia dự án ${joined.name}.`);
      navigate(`/projects/${joined.id}/board`);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Mã mời không hợp lệ");
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (!next) {
          setErrorText("");
          onClose();
        }
      }}
      placement="center"
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            {...catalogPanel}
            color="shell.fg"
            maxW="420px"
            w="full"
            p="5"
            fontFamily="'Inter Variable', sans-serif"
          >
            <Dialog.Header p="0" mb="4">
              <Dialog.Title fontSize="16px" fontWeight="700">
                {t("app.joinInvite")}
              </Dialog.Title>
            </Dialog.Header>
            <chakra.form onSubmit={submit} noValidate>
              <Stack gap="4">
                <Text fontSize="12px" color="shell.muted">
                  Nhập mã mời do trưởng nhóm cung cấp (ví dụ:{" "}
                  <Box as="code" color="shell.amberText">
                    INV-TEAMHUB-EC
                  </Box>
                  ).
                </Text>
                {errorText && (
                  <Text role="alert" fontSize="12px" color="shell.unread">
                    {errorText}
                  </Text>
                )}
                <Field.Root invalid={Boolean(errors.inviteCode)}>
                  <Field.Label fontSize="12px">Mã mời</Field.Label>
                  <Input
                    {...register("inviteCode")}
                    placeholder="INV-TEAMHUB-EC"
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    rounded="12px"
                    h="40px"
                    fontFamily="mono"
                  />
                  <Field.ErrorText>{errors.inviteCode?.message}</Field.ErrorText>
                </Field.Root>
                <HStack justify="end" gap="2">
                  <Button {...catalogButton} onClick={onClose}>
                    {t("common.cancel")}
                  </Button>
                  <Button type="submit" {...catalogPrimary} disabled={submitting}>
                    Tham gia ngay
                  </Button>
                </HStack>
              </Stack>
            </chakra.form>
            <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
              <CloseButton aria-label={t("common.close")} />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
