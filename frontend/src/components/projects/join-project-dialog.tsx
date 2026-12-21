// RHF + Zod modal allowing users to join a project by invitation code with shared 3-zone hierarchy.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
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
        <Dialog.Backdrop {...modalBackdropProps} />
        <Dialog.Positioner p="4">
          <Dialog.Content {...modalContentProps} maxW="440px">
            <chakra.form onSubmit={submit} noValidate>
              <Dialog.Header {...modalHeaderProps}>
                <Dialog.Title fontSize="16px" fontWeight="700" pe="8">
                  {t("app.joinInvite")}
                </Dialog.Title>
              </Dialog.Header>

              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Text fontSize="12.5px" color="shell.muted" lineHeight="1.55">
                    Nhập mã mời do trưởng nhóm cung cấp (ví dụ:{" "}
                    <Box as="code" color="shell.amberText" fontFamily="mono">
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
                    <Field.Label {...modalFieldLabelProps}>Mã mời</Field.Label>
                    <Input
                      {...register("inviteCode")}
                      {...modalInputProps}
                      placeholder="INV-TEAMHUB-EC"
                      h="40px"
                      fontFamily="mono"
                    />
                    <Field.ErrorText>{errors.inviteCode?.message}</Field.ErrorText>
                  </Field.Root>
                </Stack>
              </Dialog.Body>

              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button type="button" {...modalGhostButtonProps} onClick={onClose}>
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  {...modalPrimaryButtonProps}
                  disabled={submitting}
                >
                  Tham gia ngay
                </Button>
              </Dialog.Footer>
            </chakra.form>

            <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
              <CloseButton
                {...modalCloseButtonProps}
                aria-label={t("common.close")}
              />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
