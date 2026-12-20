// Shared Stitch catalog controls; all interaction states keep the dark palette.
export const catalogButton = {
  h: "auto",
  minH: "0",
  minW: "0",
  py: "2",
  px: "3.5",
  gap: "1.5",
  rounded: "12px",
  bg: "shell.card",
  color: "shell.fg",
  borderWidth: "1px",
  borderColor: "shell.border",
  fontSize: "12px",
  lineHeight: "16px",
  fontWeight: "600",
  _hover: { bg: "#1d2538" },
  _expanded: { bg: "#1d2538" },
  _focusVisible: {
    bg: "shell.card",
    color: "shell.fg",
    outline: "2px solid",
    outlineColor: "shell.amber",
    outlineOffset: "3px",
  },
} as const;
export const catalogPrimary = {
  ...catalogButton,
  bg: "shell.amber",
  bgImage: "linear-gradient(to right, #f59e0b, #d97706)",
  color: "shell.canvas",
  fontWeight: "700",
  borderWidth: "0",
  boxShadow: "0 10px 15px -3px #f59e0b33",
  _hover: { filter: "brightness(1.1)" },
  _focusVisible: {
    ...catalogButton._focusVisible,
    bg: "shell.amber",
    color: "shell.canvas",
  },
} as const;
export const catalogPanel = {
  bg: "shell.panel",
  borderWidth: "1px",
  borderColor: "shell.border",
  rounded: "16px",
} as const;
export const catalogVariables = {
  "--chakra-colors-shell-panel": "#111724",
  "--chakra-colors-shell-card": "#151c2c",
  "--chakra-colors-shell-border": "#272e3d",
};
export const projectAccents = {
  amber: {
    fg: "#f59e0b",
    text: "#ffc174",
    bg: "#f59e0b26",
    border: "#f59e0b4d",
  },
  sky: { fg: "#38bdf8", text: "#38bdf8", bg: "#0ea5e926", border: "#0ea5e94d" },
  purple: {
    fg: "#c084fc",
    text: "#d8b4fe",
    bg: "#a855f726",
    border: "#a855f74d",
  },
  emerald: {
    fg: "#34d399",
    text: "#34d399",
    bg: "#10b98126",
    border: "#10b9814d",
  },
} as const;
