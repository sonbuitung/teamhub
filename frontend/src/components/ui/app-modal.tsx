// Shared Obsidian Amber modal surface, 3-zone hierarchy (Header / Body / Footer), and focus-safe control tokens.

export const modalBackdropProps = {
  bg: "rgba(6, 9, 16, 0.78)",
  backdropFilter: "blur(6px)",
} as const;

export const modalContentProps = {
  bg: "shell.panel",
  color: "shell.fg",
  borderWidth: "1px",
  borderColor: "shell.border",
  rounded: "16px",
  w: "full",
  overflow: "hidden",
  fontFamily: "'Inter Variable', sans-serif",
  boxShadow:
    "0 24px 64px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.04)",
} as const;

export const modalHeaderProps = {
  px: "6",
  py: "4",
  bg: "#141c2c",
  borderBottomWidth: "1px",
  borderColor: "shell.border",
} as const;

export const modalBodyProps = {
  px: "6",
  py: "5",
  maxH: "70vh",
  overflowY: "auto" as const,
  css: {
    scrollbarWidth: "thin",
    scrollbarColor: "#2d3748 transparent",
    "&::-webkit-scrollbar": { width: "6px" },
    "&::-webkit-scrollbar-track": { background: "transparent" },
    "&::-webkit-scrollbar-thumb": {
      background: "#2d3748",
      borderRadius: "9999px",
    },
    "&::-webkit-scrollbar-thumb:hover": { background: "#475569" },
  },
} as const;

export const modalFooterProps = {
  px: "6",
  py: "3.5",
  bg: "#141c2c",
  borderTopWidth: "1px",
  borderColor: "shell.border",
  gap: "2.5",
} as const;

export const modalCloseButtonProps = {
  variant: "ghost" as const,
  size: "sm" as const,
  color: "shell.muted",
  rounded: "8px",
  _hover: { bg: "#1c2638", color: "shell.fg" },
  _active: { bg: "shell.border", color: "shell.fg" },
  _focusVisible: {
    outline: "2px solid",
    outlineColor: "shell.amber",
    outlineOffset: "2px",
    bg: "#1c2638",
  },
} as const;

export const modalFieldLabelProps = {
  fontSize: "12px",
  fontWeight: "600",
  color: "shell.muted",
} as const;

export const modalSectionLabelProps = {
  fontSize: "10.5px",
  fontWeight: "700",
  color: "shell.subtle",
  textTransform: "uppercase" as const,
  letterSpacing: "0.06em",
} as const;

export const modalInputProps = {
  bg: "shell.card",
  borderColor: "shell.border",
  color: "shell.fg",
  rounded: "10px",
  fontSize: "13px",
  _placeholder: { color: "shell.subtle" },
  _hover: { borderColor: "#384359" },
  _focusVisible: {
    borderColor: "shell.amber",
    outline: "1px solid",
    outlineColor: "shell.amber",
    bg: "shell.card",
  },
} as const;

export const modalPrimaryButtonProps = {
  bg: "shell.amber",
  color: "shell.canvas",
  fontWeight: "700",
  fontSize: "13px",
  rounded: "10px",
  _hover: { bg: "shell.amberHover" },
  _active: { bg: "#b45309" },
  _focusVisible: {
    outline: "2px solid",
    outlineColor: "shell.amberText",
    outlineOffset: "2px",
  },
} as const;

export const modalGhostButtonProps = {
  variant: "ghost" as const,
  color: "shell.muted",
  fontSize: "13px",
  rounded: "10px",
  _hover: { bg: "#1c2638", color: "shell.fg" },
  _active: { bg: "shell.border", color: "shell.fg" },
  _focusVisible: {
    outline: "2px solid",
    outlineColor: "shell.amber",
    outlineOffset: "2px",
    bg: "#1c2638",
  },
} as const;

export const modalOutlineButtonProps = {
  variant: "outline" as const,
  bg: "shell.card",
  borderColor: "shell.border",
  color: "shell.fg",
  fontSize: "13px",
  rounded: "10px",
  _hover: { bg: "#1c2638", borderColor: "shell.amberBorder", color: "shell.fg" },
  _active: { bg: "shell.border" },
  _focusVisible: {
    outline: "2px solid",
    outlineColor: "shell.amber",
    outlineOffset: "2px",
    bg: "#1c2638",
  },
} as const;
