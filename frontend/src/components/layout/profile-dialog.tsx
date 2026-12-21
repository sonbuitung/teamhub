// RHF + Zod profile and language preference modal synced to PATCH /api/v1/users/me.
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
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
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
import { SelectInput } from "@/components/ui/select-input";
import type { LanguageCode } from "@/lib/api-types";

const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Họ tên tối thiểu 2 ký tự"),
  preferredLanguage: z.enum(["vi", "en"]),
});

export function ProfileDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { user, updateProfile } = useAuth();
  const { lang, setLang, t } = useI18n();
  const [status, setStatus] = useState("");
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      fullName: user?.full_name ?? "",
      preferredLanguage: (user?.preferred_language ?? lang) as LanguageCode,
    },
  });

  useEffect(() => {
    if (open && user) {
      reset({
        fullName: user.full_name,
        preferredLanguage: user.preferred_language ?? lang,
      });
    }
  }, [open, user, lang, reset]);

  const submit = handleSubmit(async (values) => {
    const parsed = profileSchema.safeParse(values);
    if (!parsed.success) {
      setError("fullName", { message: parsed.error.issues[0].message });
      return;
    }
    try {
      await updateProfile(parsed.data);
      setLang(parsed.data.preferredLanguage);
      setStatus("Đã lưu hồ sơ.");
      onClose();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Lưu thất bại");
    }
  });

  return (
    <Dialog.Root
      open={open}
      onOpenChange={({ open: next }) => {
        if (!next) {
          setStatus("");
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
                  {t("app.profile")}
                </Dialog.Title>
              </Dialog.Header>

              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Box
                    px="3.5"
                    py="2.5"
                    rounded="10px"
                    bg="#0e1422"
                    borderWidth="1px"
                    borderColor="shell.border"
                  >
                    <Text fontSize="12px" color="shell.muted">
                      Email:{" "}
                      <Box as="span" color="shell.fg" fontWeight="600">
                        {user?.email}
                      </Box>
                    </Text>
                  </Box>
                  <Field.Root invalid={Boolean(errors.fullName)}>
                    <Field.Label {...modalFieldLabelProps}>
                      {t("auth.fullName")}
                    </Field.Label>
                    <Input
                      {...register("fullName")}
                      {...modalInputProps}
                      h="38px"
                    />
                    <Field.ErrorText>{errors.fullName?.message}</Field.ErrorText>
                  </Field.Root>
                  <Field.Root>
                    <Field.Label {...modalFieldLabelProps}>
                      {t("app.language")}
                    </Field.Label>
                    <Controller
                      name="preferredLanguage"
                      control={control}
                      render={({ field }) => (
                        <SelectInput
                          value={field.value}
                          onValueChange={(v) => field.onChange(v as LanguageCode)}
                          options={[
                            { value: "vi", label: "Tiếng Việt (VI)" },
                            { value: "en", label: "English (EN)" },
                          ]}
                        />
                      )}
                    />
                  </Field.Root>
                  {status && (
                    <Text fontSize="12px" color="shell.amberText">
                      {status}
                    </Text>
                  )}
                </Stack>
              </Dialog.Body>

              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button type="button" {...modalGhostButtonProps} onClick={onClose}>
                  {t("common.cancel")}
                </Button>
                <Button type="submit" {...modalPrimaryButtonProps}>
                  {t("common.save")}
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
