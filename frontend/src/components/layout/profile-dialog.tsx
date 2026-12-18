// RHF + Zod profile and language preference editor synced to PATCH /api/v1/users/me.
import {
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
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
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
              <Dialog.Title fontSize="16px" fontWeight="700">
                {t("app.profile")}
              </Dialog.Title>
            </Dialog.Header>
            <chakra.form onSubmit={submit} noValidate>
              <Stack gap="3.5">
                <Text fontSize="12px" color="shell.muted">
                  Email: {user?.email}
                </Text>
                <Field.Root invalid={Boolean(errors.fullName)}>
                  <Field.Label fontSize="12px">{t("auth.fullName")}</Field.Label>
                  <Input
                    {...register("fullName")}
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    rounded="10px"
                  />
                  <Field.ErrorText>{errors.fullName?.message}</Field.ErrorText>
                </Field.Root>
                <Field.Root>
                  <Field.Label fontSize="12px">{t("app.language")}</Field.Label>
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
                <HStack justify="end" gap="2" pt="2">
                  <Button variant="ghost" onClick={onClose}>
                    {t("common.cancel")}
                  </Button>
                  <Button type="submit" bg="shell.amber" color="shell.canvas">
                    {t("common.save")}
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
