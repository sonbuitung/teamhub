// Shared searchable single select; Chakra owns keyboard navigation and focus.
import {
  Combobox,
  createListCollection,
  useFilter,
  type InputProps,
} from "@chakra-ui/react";
import { useMemo, useState, type Ref } from "react";

export type SelectOption = { label: string; value: string; disabled?: boolean };
type SelectInputProps = Omit<
  InputProps,
  "value" | "onChange" | "defaultValue"
> & {
  options: SelectOption[];
  value: string;
  onValueChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
};
export function SelectInput({
  options,
  value,
  onValueChange,
  disabled,
  name,
  ...props
}: SelectInputProps) {
  const [query, setQuery] = useState<string | null>(null);
  const selectedLabel =
    options.find((item) => item.value === value)?.label ?? "";
  const { contains } = useFilter({ sensitivity: "base" });
  const items = useMemo(
    () => options.filter((item) => contains(item.label, query ?? "")),
    [options, query, contains],
  );
  const collection = useMemo(() => createListCollection({ items }), [items]);
  return (
    <Combobox.Root
      collection={collection}
      value={value ? [value] : []}
      inputValue={query ?? selectedLabel}
      name={name}
      disabled={disabled}
      openOnClick
      selectionBehavior="replace"
      positioning={{ strategy: "fixed", sameWidth: true }}
      onOpenChange={({ open }) => {
        if (!open) setQuery(null);
      }}
      onValueChange={({ value }) => {
        setQuery(null);
        onValueChange(value[0] ?? "");
      }}
      minW="0"
      w="full"
    >
      <Combobox.Control>
        <Combobox.Input
          bg="shell.card"
          color="shell.fg"
          borderColor="shell.border"
          rounded="lg"
          fontSize="13px"
          focusRingColor="shell.amber"
          onChange={(event) => setQuery(event.currentTarget.value)}
          {...props}
        />
        <Combobox.IndicatorGroup>
          <Combobox.Trigger
            aria-label="Mở danh sách"
            color="shell.muted"
            _hover={{ color: "shell.fg" }}
          />
        </Combobox.IndicatorGroup>
      </Combobox.Control>
      <Combobox.Positioner zIndex="popover">
        <Combobox.Content
          bg="shell.card"
          color="shell.fg"
          borderColor="shell.border"
          maxH="240px"
          overflowY="auto"
          shadow="lg"
        >
          <Combobox.Empty>Không có kết quả</Combobox.Empty>
          {items.map((item) => (
            <Combobox.Item
              key={item.value}
              item={item}
              _highlighted={{ bg: "shell.panel", color: "shell.amber" }}
            >
              <Combobox.ItemText>{item.label}</Combobox.ItemText>
              <Combobox.ItemIndicator />
            </Combobox.Item>
          ))}
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox.Root>
  );
}
