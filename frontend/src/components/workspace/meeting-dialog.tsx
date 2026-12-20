// Meeting creation & editing modal using React Hook Form with date/time validation and Google Meet toggle.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  Grid,
  Input,
  Portal,
  Stack,
  Textarea,
  chakra,
} from "@chakra-ui/react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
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
        <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            maxW="lg"
            w="full"
            p="5"
            rounded="xl"
          >
            <Dialog.Header p="0" mb="4">
              <Dialog.Title>
                {initialMeeting?.title ? "Chỉnh sửa lịch họp" : "Đặt Lịch Họp Mới"}
              </Dialog.Title>
            </Dialog.Header>
            <chakra.form
              onSubmit={handleSubmit(async (values) => {
                await onSave(values);
                reset();
              })}
            >
              <Stack gap="3">
                <Field.Root invalid={!!errors.title}>
                  <Field.Label>Tiêu đề cuộc họp</Field.Label>
                  <Input
                    placeholder="Ví dụ: Họp Sprint Review HK2..."
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    {...register("title", {
                      required: "Nhập tiêu đề cuộc họp",
                      validate: (value) =>
                        !!value.trim() || "Nhập tiêu đề cuộc họp",
                    })}
                  />
                  <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                </Field.Root>
                <Stack direction={{ base: "column", md: "row" }}>
                  <Field.Root>
                    <Field.Label>Ngày</Field.Label>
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
                        />
                      )}
                    />
                  </Field.Root>
                  <Field.Root>
                    <Field.Label>Giờ bắt đầu</Field.Label>
                    <TimePicker {...register("time", { required: true })} />
                  </Field.Root>
                  <Field.Root invalid={!!errors.endTime}>
                    <Field.Label>Giờ kết thúc</Field.Label>
                    <TimePicker
                      {...register("endTime", {
                        required: "Chọn giờ kết thúc",
                        validate: (value, values) =>
                          value > values.time ||
                          "Giờ kết thúc phải sau giờ bắt đầu",
                      })}
                    />
                    <Field.ErrorText>{errors.endTime?.message}</Field.ErrorText>
                  </Field.Root>
                </Stack>
                <Field.Root>
                  <Field.Label>Loại cuộc họp / Danh mục</Field.Label>
                  <Grid
                    as="fieldset"
                    templateColumns="repeat(2, minmax(0, 1fr))"
                    gap="1"
                    w="full"
                  >
                    {[
                      "Họp Daily / Sprint",
                      "Review UI/UX",
                      "Báo cáo GVHD",
                      "Tech Sync",
                    ].map((type, index) => (
                      <chakra.label
                        key={type}
                        display="flex"
                        alignItems="center"
                        gap="2"
                        p="2"
                        rounded="lg"
                        bg="shell.card"
                        fontSize="13px"
                        cursor="pointer"
                        css={{
                          "&:has(input:checked)": {
                            background: "#262d3d",
                            outline: "1px solid #f59e0b",
                          },
                        }}
                      >
                        <chakra.input
                          type="radio"
                          value={type}
                          {...register("category")}
                          position="absolute"
                          opacity="0"
                        />
                        <Box
                          as="span"
                          boxSize="3"
                          rounded="full"
                          bg={
                            ["#d97706", "#6d28d9", "#047857", "#1d4ed8"][index]
                          }
                          flexShrink="0"
                        />
                        {type}
                      </chakra.label>
                    ))}
                  </Grid>
                </Field.Root>
                <Field.Root>
                  <Field.Label>Ghi chú / Nội dung họp</Field.Label>
                  <Textarea
                    {...register("description")}
                    rows={2}
                    bg="shell.card"
                    borderColor="shell.border"
                    color="shell.fg"
                    placeholder="Nội dung chính, tài liệu cần chuẩn bị..."
                  />
                </Field.Root>
                <Box bg="shell.card" p="3" rounded="lg">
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
              <Dialog.Footer px="0" pb="0" pt="4">
                <Button variant="ghost" onClick={onClose}>
                  Hủy bỏ
                </Button>
                <Button
                  type="submit"
                  bg="shell.amber"
                  color="shell.canvas"
                  fontWeight="700"
                  disabled={isSubmitting}
                >
                  Lưu lịch họp
                </Button>
              </Dialog.Footer>
            </chakra.form>
            <Dialog.CloseTrigger asChild>
              <CloseButton aria-label="Đóng đặt lịch" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
