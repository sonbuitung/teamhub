// Shared Chakra calendar date picker and native time input with RHF integration.
import {
  DatePicker as ChakraDatePicker,
  Input,
  parseDate,
  type InputProps,
} from "@chakra-ui/react";
import type { Ref } from "react";
import { CalendarDays } from "lucide-react";
type PickerProps = Omit<InputProps, "type"> & { ref?: Ref<HTMLInputElement> };
const pickerStyle = {
  bg: "shell.card",
  color: "shell.fg",
  borderColor: "shell.border",
  rounded: "lg",
  fontSize: "13px",
  focusRingColor: "shell.amber",
  minW: "0",
  css: { colorScheme: "dark" },
} as const;
type DatePickerProps = Omit<
  PickerProps,
  "value" | "defaultValue" | "onChange" | "min" | "max"
> & {
  value?: string;
  onValueChange: (value: string) => void;
  min?: string;
  max?: string;
};

// Ignore incomplete input until Chakra commits a valid ISO calendar date.
function parseCalendarDate(value?: string) {
  if (!value) return undefined;
  try {
    return parseDate(value);
  } catch {
    return undefined;
  }
}

export function DatePicker({
  value,
  onValueChange,
  disabled,
  readOnly,
  name,
  min,
  max,
  ...props
}: DatePickerProps) {
  const selected = parseCalendarDate(value);
  return (
    <ChakraDatePicker.Root
      value={selected ? [selected] : []}
      onValueChange={({ valueAsString }) =>
        onValueChange(valueAsString[0] ?? "")
      }
      name={name}
      disabled={disabled}
      readOnly={readOnly}
      min={parseCalendarDate(min)}
      max={parseCalendarDate(max)}
      locale="vi-VN"
      startOfWeek={1}
      format={(date) => date.toString()}
      parse={parseCalendarDate}
      positioning={{ strategy: "fixed", hideWhenDetached: true }}
      colorPalette="orange"
      w="full"
      minW="0"
    >
      <ChakraDatePicker.Control>
        <ChakraDatePicker.Input
          {...pickerStyle}
          placeholder="YYYY-MM-DD"
          {...props}
        />
        <ChakraDatePicker.IndicatorGroup>
          <ChakraDatePicker.Trigger
            aria-label="Mở lịch chọn ngày"
            color="shell.muted"
          >
            <CalendarDays size={16} />
          </ChakraDatePicker.Trigger>
        </ChakraDatePicker.IndicatorGroup>
      </ChakraDatePicker.Control>
      <ChakraDatePicker.Positioner zIndex="popover">
        <ChakraDatePicker.Content
          bg="shell.card"
          color="shell.fg"
          borderColor="shell.border"
          maxW="calc(100vw - 32px)"
          shadow="lg"
          css={{
            "& button[data-selected]": {
              background: "var(--chakra-colors-shell-amber)",
              color: "var(--chakra-colors-shell-canvas)",
            },
          }}
        >
          <ChakraDatePicker.View view="day">
            <ChakraDatePicker.Header />
            <ChakraDatePicker.DayTable />
          </ChakraDatePicker.View>
          <ChakraDatePicker.View view="month">
            <ChakraDatePicker.Header />
            <ChakraDatePicker.MonthTable />
          </ChakraDatePicker.View>
          <ChakraDatePicker.View view="year">
            <ChakraDatePicker.Header />
            <ChakraDatePicker.YearTable />
          </ChakraDatePicker.View>
        </ChakraDatePicker.Content>
      </ChakraDatePicker.Positioner>
    </ChakraDatePicker.Root>
  );
}
export function TimePicker(props: PickerProps) {
  return <Input {...pickerStyle} {...props} type="time" />;
}
