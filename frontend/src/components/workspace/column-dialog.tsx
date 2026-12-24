// RHF + Zod modal for adding or editing a customizable Kanban column with a free color palette picker.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Field,
  Flex,
  HStack,
  Input,
  Portal,
  SimpleGrid,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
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
import {
  COLUMN_COLOR_PRESETS,
  DEFAULT_COLUMN_ACCENT_HEX,
  getColumnAccentStyles,
  hexToHsv,
  hsvToHex,
  isValidColumnAccent,
  normalizeHexColor,
  resolveColumnAccentHex,
} from "@/components/workspace/column-colors";
import type { KanbanColumn } from "@/lib/api-types";

const colSchema = z.object({
  title: z.string().trim().min(1, "Nhập tên cột trạng thái").max(60),
  accentColor: z
    .string()
    .trim()
    .refine(isValidColumnAccent, "Mã màu không hợp lệ (ví dụ: #f59e0b)"),
  wipLimitText: z
    .string()
    .trim()
    .refine((val) => {
      if (!val) return true;
      const num = Number(val);
      return Number.isInteger(num) && num >= 1 && num <= 99;
    }, "Giới hạn WIP phải là số nguyên từ 1 đến 99"),
});

interface ColumnColorPickerProps {
  value: string;
  onChange: (nextHex: string) => void;
}

// Interactive 2D saturation/brightness canvas, hue slider, native picker, hex input, and curated swatches.
function ColumnColorPicker({ value, onChange }: ColumnColorPickerProps) {
  const resolvedHex = resolveColumnAccentHex(value);
  const parsedHsv = hexToHsv(resolvedHex);
  const [hueOverride, setHueOverride] = useState<number | null>(null);
  const hue = parsedHsv.s === 0 && hueOverride !== null ? hueOverride : parsedHsv.h;
  const areaRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  function updateFromPointer(clientX: number, clientY: number) {
    const rect = areaRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const nextSat = Math.round(xRatio * 100);
    const nextVal = Math.round((1 - yRatio) * 100);
    onChange(hsvToHex(hue, nextSat, nextVal));
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    updateFromPointer(event.clientX, event.clientY);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updateFromPointer(event.clientX, event.clientY);
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    draggingRef.current = false;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  return (
    <Stack gap="3" w="full">
      {/* 2D Saturation & Brightness spectrum */}
      <Box
        ref={areaRef}
        role="application"
        aria-label="Bảng chọn màu tự do"
        position="relative"
        w="full"
        h="128px"
        rounded="10px"
        overflow="hidden"
        cursor="crosshair"
        borderWidth="1px"
        borderColor="shell.border"
        style={{
          touchAction: "none",
          backgroundColor: `hsl(${hue}, 100%, 50%)`,
          backgroundImage:
            "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <Box
          position="absolute"
          left={`${parsedHsv.s}%`}
          top={`${100 - parsedHsv.v}%`}
          transform="translate(-50%, -50%)"
          boxSize="4"
          rounded="full"
          borderWidth="2px"
          borderColor="white"
          boxShadow="0 0 0 1px rgba(0, 0, 0, 0.7), 0 2px 6px rgba(0, 0, 0, 0.5)"
          bg={resolvedHex}
          pointerEvents="none"
        />
      </Box>

      {/* Rainbow Hue slider */}
      <Box position="relative" display="flex" alignItems="center">
        <chakra.input
          type="range"
          aria-label="Sắc độ màu"
          min={0}
          max={359}
          value={hue}
          onChange={(event) => {
            const nextHue = Number(event.target.value);
            setHueOverride(nextHue);
            const nextSat = parsedHsv.s === 0 ? 85 : parsedHsv.s;
            const nextVal = parsedHsv.v === 0 ? 90 : parsedHsv.v;
            onChange(hsvToHex(nextHue, nextSat, nextVal));
          }}
          w="full"
          h="12px"
          rounded="full"
          cursor="pointer"
          appearance="none"
          style={{
            background:
              "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
          }}
        />
      </Box>

      {/* Native OS color wheel + Hex text input */}
      <HStack gap="2.5">
        <chakra.input
          type="color"
          aria-label="Chọn màu tự do"
          value={resolvedHex}
          onChange={(event) => {
            const next = normalizeHexColor(event.target.value);
            if (next) onChange(next);
          }}
          w="38px"
          h="38px"
          p="1"
          rounded="10px"
          bg="shell.card"
          borderWidth="1px"
          borderColor="shell.border"
          cursor="pointer"
          flexShrink="0"
        />
        <Input
          aria-label="Mã màu hex"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="#f59e0b"
          fontFamily="mono"
          fontSize="13px"
          h="38px"
          bg="shell.card"
          borderColor="shell.border"
          color="shell.fg"
          rounded="10px"
        />
      </HStack>

      {/* Curated quick swatches */}
      <SimpleGrid columns={6} gap="2">
        {COLUMN_COLOR_PRESETS.map((preset) => {
          const selected = resolvedHex === preset.hex;
          return (
            <chakra.button
              key={preset.hex}
              type="button"
              aria-label={`Chọn màu ${preset.name}`}
              aria-pressed={selected}
              title={`${preset.name} (${preset.hex})`}
              onClick={() => onChange(preset.hex)}
              h="28px"
              rounded="8px"
              bg={preset.hex}
              display="flex"
              alignItems="center"
              justifyContent="center"
              borderWidth="2px"
              borderColor={selected ? "white" : "transparent"}
              boxShadow={selected ? `0 0 0 2px ${preset.hex}` : "none"}
              cursor="pointer"
              transition="transform 0.12s ease"
              _hover={{ transform: "scale(1.06)" }}
            >
              {selected && (
                <Box color="#0b0f17" display="flex">
                  <ShellIcon name="check" size={14} />
                </Box>
              )}
            </chakra.button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}

export function ColumnDialog({
  open,
  column,
  onClose,
  onSave,
}: {
  open: boolean;
  column?: KanbanColumn | null;
  onClose: () => void;
  onSave: (values: {
    title: string;
    accentColor: string;
    wipLimit: number | null;
  }) => void | Promise<void>;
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
      accentColor: resolveColumnAccentHex(column?.accent_color ?? DEFAULT_COLUMN_ACCENT_HEX),
      wipLimitText: column?.wip_limit ? String(column.wip_limit) : "",
    },
  });

  const watchedTitle = useWatch({ control, name: "title" });
  const watchedAccent = useWatch({ control, name: "accentColor" });
  const watchedWip = useWatch({ control, name: "wipLimitText" });
  const previewAccent = getColumnAccentStyles(watchedAccent);
  const previewWip =
    watchedWip?.trim() && Number.isInteger(Number(watchedWip)) && Number(watchedWip) >= 1
      ? Number(watchedWip)
      : null;

  useEffect(() => {
    if (open) {
      reset({
        title: column?.title ?? "",
        accentColor: resolveColumnAccentHex(column?.accent_color ?? DEFAULT_COLUMN_ACCENT_HEX),
        wipLimitText: column?.wip_limit ? String(column.wip_limit) : "",
      });
    }
  }, [open, column, reset]);

  const submit = handleSubmit(async (values) => {
    const parsed = colSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        const fieldName =
          key === "accentColor"
            ? "accentColor"
            : key === "wipLimitText"
              ? "wipLimitText"
              : "title";
        setError(fieldName, { message: issue.message });
      }
      return;
    }
    await onSave({
      title: parsed.data.title,
      accentColor: resolveColumnAccentHex(parsed.data.accentColor),
      wipLimit: parsed.data.wipLimitText ? Number(parsed.data.wipLimitText) : null,
    });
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
                  {column ? "Chỉnh sửa cột Kanban" : "Thêm cột trạng thái mới"}
                </Dialog.Title>
              </Dialog.Header>

              <Dialog.Body {...modalBodyProps}>
                <Stack gap="4">
                  <Field.Root invalid={Boolean(errors.title)}>
                    <Field.Label {...modalFieldLabelProps}>Tên cột</Field.Label>
                    <Input
                      {...register("title")}
                      {...modalInputProps}
                      h="38px"
                      placeholder="Ví dụ: Kiểm thử UAT"
                    />
                    <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
                  </Field.Root>

                  {/* Live column header preview */}
                  <Box
                    rounded="12px"
                    overflow="hidden"
                    borderWidth="1px"
                    borderColor={previewAccent.columnBorder}
                    bg="shell.panel"
                  >
                    <Flex
                      justify="space-between"
                      align="center"
                      px="3.5"
                      py="2.5"
                      bg="shell.panel"
                      bgImage={previewAccent.headerBg}
                      borderTopWidth="3px"
                      borderTopColor={previewAccent.hex}
                      borderBottomWidth="1px"
                      borderBottomColor={previewAccent.headerBorderBottom}
                    >
                      <HStack gap="2" minW="0">
                        <Box
                          boxSize="2.5"
                          rounded="full"
                          bg={previewAccent.hex}
                          boxShadow={previewAccent.dotGlow}
                          flexShrink="0"
                        />
                        <Text fontSize="12.5px" fontWeight="700" color="shell.fg" truncate>
                          {watchedTitle?.trim() || "Xem trước cột trạng thái"}
                        </Text>
                        <Badge
                          bg={previewAccent.badgeBg}
                          color="shell.fg"
                          borderWidth="1px"
                          borderColor={previewAccent.badgeBorder}
                          rounded="full"
                          fontFamily="mono"
                          fontSize="10px"
                          px="2"
                        >
                          {previewWip ? `0/${previewWip}` : "0"}
                        </Badge>
                      </HStack>
                      <Text fontSize="11px" fontFamily="mono" color="shell.muted">
                        {previewAccent.hex.toUpperCase()}
                      </Text>
                    </Flex>
                  </Box>

                  <Field.Root invalid={Boolean(errors.wipLimitText)}>
                    <Field.Label {...modalFieldLabelProps}>
                      Giới hạn WIP (tùy chọn — để trống nếu không giới hạn)
                    </Field.Label>
                    <Input
                      {...register("wipLimitText")}
                      {...modalInputProps}
                      type="number"
                      min={1}
                      max={99}
                      h="38px"
                      placeholder="Ví dụ: 3 (cảnh báo khi vượt quá 3 công việc)"
                    />
                    <Field.ErrorText>{errors.wipLimitText?.message}</Field.ErrorText>
                  </Field.Root>

                  <Field.Root invalid={Boolean(errors.accentColor)}>
                    <Field.Label {...modalFieldLabelProps}>Màu nhấn</Field.Label>
                    <Controller
                      name="accentColor"
                      control={control}
                      render={({ field }) => (
                        <ColumnColorPicker
                          value={field.value}
                          onChange={field.onChange}
                        />
                      )}
                    />
                    <Field.ErrorText>{errors.accentColor?.message}</Field.ErrorText>
                  </Field.Root>
                </Stack>
              </Dialog.Body>

              <Dialog.Footer {...modalFooterProps} justifyContent="flex-end">
                <Button type="button" {...modalGhostButtonProps} onClick={onClose}>
                  Hủy bỏ
                </Button>
                <Button type="submit" {...modalPrimaryButtonProps}>
                  Lưu cột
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
