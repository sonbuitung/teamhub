// Custom Obsidian Amber DatePicker and TimePicker shared across all forms and modals (RHF Controller & register compatible).
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Input,
  Popover,
  SimpleGrid,
  Stack,
  Text,
  type InputProps,
} from "@chakra-ui/react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from "react";

type PickerProps = Omit<InputProps, "type"> & { ref?: Ref<HTMLInputElement> };

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const MONTH_LABELS = [
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
];
const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) =>
  String(i * 5).padStart(2, "0"),
);
const QUICK_TIMES = ["08:00", "09:00", "14:00", "17:00"];

const baseInputStyle = {
  bg: "shell.card",
  color: "shell.fg",
  borderColor: "shell.border",
  rounded: "10px",
  fontSize: "13px",
  fontFamily: "mono",
  minW: "0",
  pr: "9",
  _placeholder: { color: "shell.subtle" },
  _hover: { borderColor: "#384359" },
  _focusVisible: {
    borderColor: "shell.amber",
    outline: "1px solid",
    outlineColor: "shell.amber",
    bg: "shell.card",
  },
} as const;

const popoverSurfaceStyle = {
  bg: "shell.panel",
  color: "shell.fg",
  borderWidth: "1px",
  borderColor: "shell.border",
  rounded: "14px",
  shadow: "0 20px 44px rgba(0, 0, 0, 0.65)",
  fontFamily: "'Inter Variable', sans-serif",
  overflow: "hidden",
} as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseIsoParts(
  value?: string,
): { year: number; month: number; day: number } | null {
  if (!value || !ISO_DATE_RE.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const check = new Date(y, m - 1, d);
  if (
    check.getFullYear() !== y ||
    check.getMonth() !== m - 1 ||
    check.getDate() !== d
  ) {
    return null;
  }
  return { year: y, month: m - 1, day: d };
}

function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

// Build a 6-row Monday-first calendar grid using pure local arithmetic (no UTC shift).
function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const offset = (firstDay.getDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  const startDate = new Date(year, month, 1 - offset);
  const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i,
    );
    cells.push({
      iso: formatIsoDate(
        cellDate.getFullYear(),
        cellDate.getMonth(),
        cellDate.getDate(),
      ),
      day: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === month,
    });
  }
  return cells;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

type DatePickerProps = Omit<
  PickerProps,
  "value" | "defaultValue" | "onChange" | "min" | "max"
> & {
  value?: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
};

export function DatePicker({
  value,
  onValueChange,
  disabled,
  readOnly,
  name,
  min,
  max,
  onBlur,
  ref,
  ...props
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"day" | "month">("day");
  const [draft, setDraft] = useState<string | null>(null);
  const todayIso = useMemo(() => getTodayIso(), []);
  const parsedValue = useMemo(() => parseIsoParts(value), [value]);

  const [cursor, setCursor] = useState<{ year: number; month: number }>(() => {
    const base = parsedValue ?? parseIsoParts(todayIso)!;
    return { year: base.year, month: base.month };
  });

  const displayValue = draft ?? value ?? "";
  const cells = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  function openCalendar() {
    if (disabled || readOnly) return;
    const base = parseIsoParts(value) ?? parseIsoParts(todayIso)!;
    setCursor({ year: base.year, month: base.month });
    setViewMode("day");
    setOpen(true);
  }

  function isDisabledDate(iso: string): boolean {
    if (min && ISO_DATE_RE.test(min) && iso < min) return true;
    if (max && ISO_DATE_RE.test(max) && iso > max) return true;
    return false;
  }

  function selectDate(iso: string) {
    if (isDisabledDate(iso)) return;
    setDraft(null);
    onValueChange(iso);
    setOpen(false);
  }

  function shiftMonth(delta: number) {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open: nextOpen }) => {
        if (nextOpen) {
          openCalendar();
        } else {
          setOpen(false);
        }
      }}
      positioning={{ strategy: "fixed", placement: "bottom-start", gutter: 6 }}
    >
      <Popover.Anchor asChild>
        <Box position="relative" w="full" minW="0">
          <Input
            ref={ref}
            name={name}
            disabled={disabled}
            readOnly={readOnly}
            placeholder="YYYY-MM-DD"
            autoComplete="off"
            value={displayValue}
            onChange={(event) => {
              const next = event.target.value;
              setDraft(next);
              if (next === "" || parseIsoParts(next)) {
                onValueChange(next);
              }
            }}
            onBlur={(event) => {
              if (draft !== null) {
                if (draft === "" || parseIsoParts(draft)) {
                  onValueChange(draft);
                }
                setDraft(null);
              }
              onBlur?.(event);
            }}
            {...baseInputStyle}
            {...props}
          />
          <IconButton
            type="button"
            variant="plain"
            size="xs"
            aria-label="Mở lịch chọn ngày"
            disabled={disabled || readOnly}
            position="absolute"
            right="1.5"
            top="50%"
            transform="translateY(-50%)"
            boxSize="7"
            minW="7"
            rounded="7px"
            color={open ? "shell.amber" : "shell.muted"}
            bg={open ? "shell.amberBg" : "transparent"}
            _hover={{ bg: "#1c2638", color: "shell.amberText" }}
            _focusVisible={{
              outline: "2px solid",
              outlineColor: "shell.amber",
              outlineOffset: "1px",
              bg: "#1c2638",
            }}
            onClick={() => (open ? setOpen(false) : openCalendar())}
          >
            <CalendarDays size={15} />
          </IconButton>
        </Box>
      </Popover.Anchor>

      <Popover.Positioner zIndex="popover">
        <Popover.Content
          {...popoverSurfaceStyle}
          w="296px"
          maxW="calc(100vw - 32px)"
          p="3.5"
          aria-label="Lịch chọn ngày"
        >
          {/* Calendar Header */}
          <Flex align="center" justify="space-between" mb="3">
            <IconButton
              type="button"
              variant="ghost"
              size="xs"
              aria-label={viewMode === "day" ? "Tháng trước" : "Năm trước"}
              boxSize="7"
              minW="7"
              rounded="8px"
              color="shell.muted"
              _hover={{ bg: "shell.card", color: "shell.fg" }}
              onClick={() =>
                viewMode === "day"
                  ? shiftMonth(-1)
                  : setCursor((c) => ({ ...c, year: c.year - 1 }))
              }
            >
              <ChevronLeft size={16} />
            </IconButton>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              px="2.5"
              h="7"
              rounded="8px"
              fontSize="13px"
              fontWeight="700"
              color="shell.fg"
              _hover={{ bg: "shell.card", color: "shell.amberText" }}
              onClick={() =>
                setViewMode((mode) => (mode === "day" ? "month" : "day"))
              }
            >
              {viewMode === "day"
                ? `${MONTH_LABELS[cursor.month]}, ${cursor.year}`
                : `Năm ${cursor.year}`}
            </Button>

            <IconButton
              type="button"
              variant="ghost"
              size="xs"
              aria-label={viewMode === "day" ? "Tháng sau" : "Năm sau"}
              boxSize="7"
              minW="7"
              rounded="8px"
              color="shell.muted"
              _hover={{ bg: "shell.card", color: "shell.fg" }}
              onClick={() =>
                viewMode === "day"
                  ? shiftMonth(1)
                  : setCursor((c) => ({ ...c, year: c.year + 1 }))
              }
            >
              <ChevronRight size={16} />
            </IconButton>
          </Flex>

          {viewMode === "day" ? (
            <>
              <SimpleGrid columns={7} gap="1" mb="1.5">
                {WEEKDAYS.map((weekday) => (
                  <Text
                    key={weekday}
                    textAlign="center"
                    fontSize="10.5px"
                    fontFamily="mono"
                    fontWeight="600"
                    color="shell.subtle"
                    py="0.5"
                  >
                    {weekday}
                  </Text>
                ))}
              </SimpleGrid>

              <SimpleGrid columns={7} gap="1">
                {cells.map((cell) => {
                  const isSelected = value === cell.iso;
                  const isToday = todayIso === cell.iso;
                  const cellDisabled = isDisabledDate(cell.iso);
                  return (
                    <Button
                      key={cell.iso}
                      type="button"
                      variant="plain"
                      size="xs"
                      aria-label={`Chọn ngày ${cell.iso}`}
                      aria-pressed={isSelected}
                      disabled={cellDisabled}
                      h="32px"
                      minW="0"
                      p="0"
                      rounded="8px"
                      fontSize="12px"
                      fontWeight={isSelected ? "700" : isToday ? "600" : "500"}
                      bg={isSelected ? "shell.amber" : "transparent"}
                      color={
                        isSelected
                          ? "shell.canvas"
                          : isToday
                            ? "shell.amberText"
                            : cell.inCurrentMonth
                              ? "shell.fg"
                              : "shell.subtle"
                      }
                      opacity={
                        cellDisabled ? 0.3 : cell.inCurrentMonth || isSelected ? 1 : 0.48
                      }
                      borderWidth="1px"
                      borderColor={
                        isSelected
                          ? "shell.amber"
                          : isToday
                            ? "shell.amberBorder"
                            : "transparent"
                      }
                      _hover={
                        cellDisabled
                          ? undefined
                          : isSelected
                            ? { bg: "shell.amberHover", color: "shell.canvas" }
                            : { bg: "shell.card", color: "shell.fg" }
                      }
                      onClick={() => selectDate(cell.iso)}
                    >
                      {cell.day}
                    </Button>
                  );
                })}
              </SimpleGrid>
            </>
          ) : (
            <SimpleGrid columns={3} gap="1.5" py="1">
              {MONTH_LABELS.map((label, monthIdx) => {
                const isCurrent = cursor.month === monthIdx;
                return (
                  <Button
                    key={label}
                    type="button"
                    variant="plain"
                    size="xs"
                    h="34px"
                    rounded="8px"
                    fontSize="12px"
                    fontWeight={isCurrent ? "700" : "500"}
                    bg={isCurrent ? "shell.amberBg" : "shell.card"}
                    color={isCurrent ? "shell.amberText" : "shell.fg"}
                    borderWidth="1px"
                    borderColor={isCurrent ? "shell.amberBorder" : "shell.border"}
                    _hover={{ bg: "#1c2638", borderColor: "shell.amberBorder" }}
                    onClick={() => {
                      setCursor((c) => ({ ...c, month: monthIdx }));
                      setViewMode("day");
                    }}
                  >
                    {label}
                  </Button>
                );
              })}
            </SimpleGrid>
          )}

          {/* Footer shortcuts */}
          <Flex
            mt="3"
            pt="2.5"
            borderTopWidth="1px"
            borderColor="shell.border"
            justify="space-between"
            align="center"
          >
            <Button
              type="button"
              size="xs"
              variant="ghost"
              color="shell.amberText"
              fontWeight="600"
              disabled={isDisabledDate(todayIso)}
              onClick={() => selectDate(todayIso)}
            >
              Hôm nay
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              color="shell.muted"
              onClick={() => {
                setDraft(null);
                onValueChange("");
                setOpen(false);
              }}
            >
              Xóa
            </Button>
          </Flex>
        </Popover.Content>
      </Popover.Positioner>
    </Popover.Root>
  );
}

type TimePickerProps = PickerProps & {
  onValueChange?: (value: string) => void;
};

// Synchronize custom time selection to both controlled state and uncontrolled RHF register() inputs.
function emitNativeInputValue(input: HTMLInputElement | null, next: string) {
  if (!input) return;
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  );
  descriptor?.set?.call(input, next);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

export function TimePicker({
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  readOnly,
  ref,
  ...props
}: TimePickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const initialStr =
    typeof value === "string"
      ? value
      : typeof defaultValue === "string"
        ? defaultValue
        : "09:00";
  const [uncontrolledTime, setUncontrolledTime] = useState(
    initialStr || "09:00",
  );
  const selectedTime =
    typeof value === "string" && value ? value : uncontrolledTime;

  const parsedMatch = TIME_RE.exec(selectedTime);
  const currentHour = parsedMatch ? parsedMatch[1] : "09";
  const currentMinute = parsedMatch ? parsedMatch[2] : "00";

  function syncFromDom() {
    const raw = inputRef.current?.value;
    if (raw && TIME_RE.test(raw)) {
      setUncontrolledTime(raw);
    }
  }

  function commitTime(nextTime: string) {
    setUncontrolledTime(nextTime);
    if (onValueChange) {
      onValueChange(nextTime);
    }
    if (value === undefined) {
      emitNativeInputValue(inputRef.current, nextTime);
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.value;
    if (TIME_RE.test(next)) {
      setUncontrolledTime(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  }

  const inputControlledProps =
    value !== undefined
      ? { value }
      : defaultValue !== undefined
        ? { defaultValue }
        : {};

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open: nextOpen }) => {
        if (nextOpen && !disabled && !readOnly) {
          syncFromDom();
          setOpen(true);
        } else {
          setOpen(false);
        }
      }}
      positioning={{ strategy: "fixed", placement: "bottom-start", gutter: 6 }}
    >
      <Popover.Anchor asChild>
        <Box position="relative" w="full" minW="0">
          <Input
            ref={(el) => {
              inputRef.current = el;
              assignRef(ref, el);
            }}
            type="text"
            inputMode="numeric"
            placeholder="HH:mm"
            maxLength={5}
            autoComplete="off"
            disabled={disabled}
            readOnly={readOnly}
            onChange={handleInputChange}
            {...baseInputStyle}
            {...inputControlledProps}
            {...props}
          />
          <IconButton
            type="button"
            variant="plain"
            size="xs"
            aria-label="Mở bảng chọn giờ"
            disabled={disabled || readOnly}
            position="absolute"
            right="1.5"
            top="50%"
            transform="translateY(-50%)"
            boxSize="7"
            minW="7"
            rounded="7px"
            color={open ? "shell.amber" : "shell.muted"}
            bg={open ? "shell.amberBg" : "transparent"}
            _hover={{ bg: "#1c2638", color: "shell.amberText" }}
            _focusVisible={{
              outline: "2px solid",
              outlineColor: "shell.amber",
              outlineOffset: "1px",
              bg: "#1c2638",
            }}
            onClick={() => {
              if (disabled || readOnly) return;
              if (!open) syncFromDom();
              setOpen((prev) => !prev);
            }}
          >
            <Clock size={15} />
          </IconButton>
        </Box>
      </Popover.Anchor>

      <Popover.Positioner zIndex="popover">
        <Popover.Content
          {...popoverSurfaceStyle}
          w="248px"
          p="3"
          aria-label="Bảng chọn giờ"
        >
          <Flex
            align="center"
            justify="space-between"
            pb="2.5"
            mb="2.5"
            borderBottomWidth="1px"
            borderColor="shell.border"
          >
            <Text
              fontFamily="mono"
              fontSize="16px"
              fontWeight="700"
              color="shell.amberText"
            >
              {currentHour}:{currentMinute}
            </Text>
            <Badge
              bg="shell.card"
              color="shell.muted"
              borderWidth="1px"
              borderColor="shell.border"
              fontSize="10px"
            >
              24 giờ
            </Badge>
          </Flex>

          <SimpleGrid columns={2} gap="2">
            {/* Hours column */}
            <Stack gap="1">
              <Text
                fontSize="10px"
                fontWeight="600"
                color="shell.subtle"
                textTransform="uppercase"
                textAlign="center"
              >
                Giờ
              </Text>
              <Stack
                gap="0.5"
                maxH="180px"
                overflowY="auto"
                pr="1"
                css={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "#2d3748 transparent",
                }}
              >
                {HOURS.map((hour) => {
                  const active = hour === currentHour;
                  return (
                    <Button
                      key={hour}
                      type="button"
                      size="xs"
                      variant="plain"
                      aria-label={`Chọn ${hour} giờ`}
                      aria-pressed={active}
                      h="28px"
                      rounded="7px"
                      fontFamily="mono"
                      fontSize="12px"
                      fontWeight={active ? "700" : "500"}
                      bg={active ? "shell.amber" : "transparent"}
                      color={active ? "shell.canvas" : "shell.fg"}
                      _hover={
                        active
                          ? { bg: "shell.amberHover", color: "shell.canvas" }
                          : { bg: "shell.card", color: "shell.fg" }
                      }
                      onClick={() => commitTime(`${hour}:${currentMinute}`)}
                    >
                      {hour}
                    </Button>
                  );
                })}
              </Stack>
            </Stack>

            {/* Minutes column */}
            <Stack gap="1">
              <Text
                fontSize="10px"
                fontWeight="600"
                color="shell.subtle"
                textTransform="uppercase"
                textAlign="center"
              >
                Phút
              </Text>
              <Stack
                gap="0.5"
                maxH="180px"
                overflowY="auto"
                pr="1"
                css={{
                  scrollbarWidth: "thin",
                  scrollbarColor: "#2d3748 transparent",
                }}
              >
                {MINUTES.map((minute) => {
                  const active = minute === currentMinute;
                  return (
                    <Button
                      key={minute}
                      type="button"
                      size="xs"
                      variant="plain"
                      aria-label={`Chọn ${minute} phút`}
                      aria-pressed={active}
                      h="28px"
                      rounded="7px"
                      fontFamily="mono"
                      fontSize="12px"
                      fontWeight={active ? "700" : "500"}
                      bg={active ? "shell.amber" : "transparent"}
                      color={active ? "shell.canvas" : "shell.fg"}
                      _hover={
                        active
                          ? { bg: "shell.amberHover", color: "shell.canvas" }
                          : { bg: "shell.card", color: "shell.fg" }
                      }
                      onClick={() => commitTime(`${currentHour}:${minute}`)}
                    >
                      {minute}
                    </Button>
                  );
                })}
              </Stack>
            </Stack>
          </SimpleGrid>

          {/* Quick preset times + Done */}
          <Flex
            mt="2.5"
            pt="2.5"
            borderTopWidth="1px"
            borderColor="shell.border"
            align="center"
            justify="space-between"
            gap="1.5"
          >
            <HStack gap="1" flexWrap="wrap">
              {QUICK_TIMES.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="2xs"
                  variant="ghost"
                  px="1.5"
                  h="22px"
                  rounded="6px"
                  fontFamily="mono"
                  fontSize="10.5px"
                  bg={selectedTime === preset ? "shell.amberBg" : "shell.card"}
                  color={
                    selectedTime === preset ? "shell.amberText" : "shell.muted"
                  }
                  _hover={{ bg: "#1c2638", color: "shell.fg" }}
                  onClick={() => {
                    commitTime(preset);
                    setOpen(false);
                  }}
                >
                  {preset}
                </Button>
              ))}
            </HStack>
            <Button
              type="button"
              size="2xs"
              px="2"
              h="24px"
              rounded="6px"
              bg="shell.amber"
              color="shell.canvas"
              fontWeight="700"
              _hover={{ bg: "shell.amberHover" }}
              onClick={() => setOpen(false)}
            >
              Xong
            </Button>
          </Flex>
        </Popover.Content>
      </Popover.Positioner>
    </Popover.Root>
  );
}
