// Stitch shell icons and preview actions shared by the header and sidebar.
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Portal,
  Text,
} from "@chakra-ui/react";
import type { ReactElement } from "react";

export function ShellIcon({
  name,
  size = 20,
}: {
  name: string;
  size?: number;
}) {
  return (
    <Box
      as="span"
      aria-hidden="true"
      fontFamily="'Material Symbols Outlined'"
      fontWeight="400"
      fontStyle="normal"
      fontSize={`${size}px`}
      lineHeight="1"
      display="inline-block"
      flexShrink="0"
      whiteSpace="nowrap"
      css={{
        fontFeatureSettings: '"liga"',
        WebkitFontSmoothing: "antialiased",
      }}
    >
      {name}
    </Box>
  );
}

export function ShellAction({
  title,
  children,
  preview = true,
}: {
  title: string;
  children: ReactElement;
  preview?: boolean;
}) {
  if (!preview) return children;
  return (
    <Dialog.Root placement="center">
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderColor="shell.border"
            borderWidth="1px"
            rounded="xl"
            mx="4"
          >
            <Dialog.Header>
              <Dialog.Title>{title}</Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Text color="shell.muted">
                Tính năng này sẽ được bổ sung trong phiên bản tiếp theo.
              </Text>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button>Đóng</Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
            <Dialog.CloseTrigger asChild position="absolute" top="2" right="2">
              <CloseButton aria-label="Đóng" />
            </Dialog.CloseTrigger>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
