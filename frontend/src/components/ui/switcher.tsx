// Accessible boolean switch with a native input for React Hook Form registration.
import { Switch, type SwitchRootProps } from "@chakra-ui/react";
import type { ComponentProps, ReactNode } from "react";
type SwitcherProps = Omit<ComponentProps<"input">, "size"> & {
  label: ReactNode;
  invalid?: boolean;
  size?: SwitchRootProps["size"];
  onCheckedChange?: (checked: boolean) => void;
};
export function Switcher({
  label,
  invalid,
  size = "sm",
  disabled,
  checked,
  defaultChecked,
  onCheckedChange,
  ...inputProps
}: SwitcherProps) {
  return (
    <Switch.Root
      size={size}
      disabled={disabled}
      invalid={invalid}
      checked={checked}
      defaultChecked={defaultChecked}
      onCheckedChange={({ checked }) => onCheckedChange?.(checked)}
      colorPalette="orange"
      gap="3"
      cursor={disabled ? "not-allowed" : "pointer"}
    >
      <Switch.HiddenInput role="switch" {...inputProps} />
      <Switch.Control _checked={{ bg: "shell.amber" }}>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>{label}</Switch.Label>
    </Switch.Root>
  );
}
