// Meeting creation & editing modal using shared 3-zone hierarchy and custom DatePicker/TimePicker.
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
  Textarea,
  chakra,
} from "@chakra-ui/react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { ShellIcon } from "@/components/layout/shell-primitives";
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
import { DatePicker, TimePicker } from "@/components/ui/date-time-picker";
import { Switcher } from "@/components/ui/switcher";

export interface MeetingFormValues {
  title: string;
  date: string;
  time: string;
  endTime: string;
  category: string;
  meet: boolean;
  description: string;
}

const MEETING_CATEGORIES = [
  { label: "Họp Daily / Sprint", color: "#d97706" },
  { label: "Review UI/UX", color: "#8b5cf6" },
  { label: "Báo cáo GVHD", color: "#10b981" },
  { label: "Tech Sync", color: "#3b82f6" },
];

export function MeetingDialog({
  open,
  initialDate = "2024-05-20",
  initialMeeting,
  onClose,
  onSave,
}: {
  open: boolean;
  initialDate?: string;
  initialMeeting?: Partial<MeetingFormValues> | null;
  onClose: () => void;
  onSave: (values: MeetingFormValues) => void | Promise<void>;
}) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MeetingFormValues>({
    defaultValues: {
      title: initialMeeting?.title ?? "",
      date: initialMeeting?.date ?? initialDate,
      time: initialMeeting?.time ?? "09:00",
      endTime: initialMeeting?.endTime ?? "10:00",
      category: initialMeeting?.category ?? "Họp Daily / Sprint",
      meet: initialMeeting?.meet ?? true,
      description: initialMeeting?.description ?? "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: initialMeeting?.title ?? "",
        date: initialMeeting?.date ?? initialDate,
        time: initialMeeting?.time ?? "09:00",
        endTime: initialMeeting?.endTime ?? "10:00",
        category: initialMeeting?.category ?? "Họp Daily / Sprint",
        meet: initialMeeting?.meet ?? true,
        description: initialMeeting?.description ?? "",
      });
    }
  }, [open, initialMeeting, initialDate, reset]);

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
          <Dialog.Content {...modalContentProps} maxW="540px">
            <chakra.form
              onSubmit={handleSubmit(async (values) => {
                await onSave(values);
                reset();
              })}
              noValidate
            >
              <Dialog.Header {...modalHeaderProps}>
                <HStack gap="2.5" pe="8">
                  <Box
                    boxSize="8"
                    rounded="10px"
                    bg="shell.amberBg"
                    color="shell.amber"
                    borderWidth="1px"
                    borderColor="shell.amberBorder"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    flexShrink="0"
                  >
                    <ShellIcon name="calendar_add_on" size={18} />
                  </Box>
                  <Stack gap="0.5">
                    <Dialog.Title fontSize="16px" fontWeight="700">
                      {initialMeeting?.title
                        ? "Chỉnh sửa lịch họp"
                        : "Đặt Lịch Họp Mới"}
                    </Dialog.Title>
                    <Dialog.Description fontSize="12px" color="shell.muted">
                      Chọn ngày, khung giờ và gửi thông báo tới thành viên dự án
                    </Dialog.Description>
                  </Stack>
                </HStack>
              </Dialog.Header>

              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Field.Root invalid={!!errors.title}>
                    <Field.Label {...modalFieldLabelProps}>
                      Tiêu đề cuộc họp
                    </Field.Label>
                    <Input
                      {...modalInputProps}
                      h="40px"
                      placeholder="Ví dụ: Họp Sprint Review HK2..."
                      {...register("title", {
                        required: "Nhập tiêu đề cuộc họp",
                        validate: (value) =>
                          !!value.trim() || "Nhập tiêu đề cuộc họp",
                      })}
                    />
                    <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                  </Field.Root>

                  <Grid
                    templateColumns={{
                      base: "1fr",
                      md: "1.25fr 1fr 1fr",
                    }}
                    gap="3"
                  >
                    <Field.Root>
                      <Field.Label {...modalFieldLabelProps}>Ngày</Field.Label>
                      <Controller
                        name="date"
                        control={control}
                        rules={{ required: true }}
                        render={({ field }) => (
                          <DatePicker
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            h="38px"
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root>
                      <Field.Label {...modalFieldLabelProps}>
                        Giờ bắt đầu
                      </Field.Label>
                      <Controller
                        name="time"
                        control={control}
                        rules={{ required: true }}
                        render={({ field }) => (
                          <TimePicker
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            h="38px"
                          />
                        )}
                      />
                    </Field.Root>
                    <Field.Root invalid={!!errors.endTime}>
                      <Field.Label {...modalFieldLabelProps}>
                        Giờ kết thúc
                      </Field.Label>
                      <Controller
                        name="endTime"
                        control={control}
                        rules={{
                          required: "Chọn giờ kết thúc",
                          validate: (value, values) =>
                            value > values.time ||
                            "Giờ kết thúc phải sau giờ bắt đầu",
                        }}
                        render={({ field }) => (
                          <TimePicker
                            name={field.name}
                            ref={field.ref}
                            onBlur={field.onBlur}
                            value={field.value}
                            onValueChange={field.onChange}
                            h="38px"
                          />
                        )}
                      />
                      <Field.ErrorText>{errors.endTime?.message}</Field.ErrorText>
                    </Field.Root>
                  </Grid>

                  <Field.Root>
                    <Field.Label {...modalFieldLabelProps}>
                      Loại cuộc họp / Danh mục
                    </Field.Label>
                    <Grid
                      as="fieldset"
                      templateColumns="repeat(2, minmax(0, 1fr))"
                      gap="2"
                      w="full"
                    >
                      {MEETING_CATEGORIES.map(({ label, color }) => (
                        <chakra.label
                          key={label}
                          display="flex"
                          alignItems="center"
                          gap="2.5"
                          px="3"
                          py="2.5"
                          rounded="10px"
                          bg="shell.card"
                          borderWidth="1px"
                          borderColor="shell.border"
                          fontSize="12.5px"
                          fontWeight="500"
                          cursor="pointer"
                          transition="all 140ms ease"
                          _hover={{ bg: "#1c2638", borderColor: "#384359" }}
                          css={{
                            "&:has(input:checked)": {
                              background: "#1c2638",
                              borderColor: "#f59e0b",
                              color: "#f3f4f6",
                              fontWeight: 600,
                            },
                          }}
                        >
                          <chakra.input
                            type="radio"
                            value={label}
                            {...register("category")}
                            position="absolute"
                            opacity="0"
                          />
                          <Box
                            as="span"
                            boxSize="2.5"
                            rounded="full"
                            bg={color}
                            flexShrink="0"
                          />
                          {label}
                        </chakra.label>
                      ))}
                    </Grid>
                  </Field.Root>

                  <Field.Root>
                    <Field.Label {...modalFieldLabelProps}>
                      Ghi chú / Nội dung họp
                    </Field.Label>
                    <Textarea
                      {...register("description")}
                      {...modalInputProps}
                      rows={2}
                      resize="none"
                      placeholder="Nội dung chính, tài liệu cần chuẩn bị..."
                    />
                  </Field.Root>

                  <Box
                    bg="#0e1422"
                    borderWidth="1px"
                    borderColor="shell.border"
                    p="3.5"
                    rounded="10px"
                  >
                    <Controller
                      name="meet"
                      control={control}
                      render={({ field }) => (
                        <Switcher
                          label="Tự động gắn Google Meet link"
                          name={field.name}
                          ref={field.ref}
                          onBlur={field.onBlur}
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      )}
                    />
                  </Box>
                </Stack>
              </Dialog.Body>

              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button
                  type="button"
                  {...modalGhostButtonProps}
                  onClick={onClose}
                >
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  {...modalPrimaryButtonProps}
                  disabled={isSubmitting}
                >
                  Lưu lịch họp
                </Button>
              </Dialog.Footer>
            </chakra.form>

            <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
              <CloseButton
                {...modalCloseButtonProps}
                aria-label="Đóng đặt lịch"
              />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
