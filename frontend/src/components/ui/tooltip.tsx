// Accessible tooltip for compact navigation and icon controls.
import { Portal, Tooltip as ChakraTooltip } from "@chakra-ui/react";
import type { ReactElement } from "react";

export function Tooltip({
  label,
  disabled = false,
  children,
}: {
  label: string;
  disabled?: boolean;
  children: ReactElement;
}) {
  if (disabled) return children;
  return (
    <ChakraTooltip.Root openDelay={200}>
      <ChakraTooltip.Trigger asChild>{children}</ChakraTooltip.Trigger>
      <Portal>
        <ChakraTooltip.Positioner>
          <ChakraTooltip.Content>{label}</ChakraTooltip.Content>
        </ChakraTooltip.Positioner>
      </Portal>
    </ChakraTooltip.Root>
  );
}
