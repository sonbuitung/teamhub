// Fixed Obsidian Amber system; components consume semantic roles.
import {
  createSystem,
  defaultConfig,
  defineConfig,
  defineRecipe,
  defineSlotRecipe,
} from "@chakra-ui/react";
import { design } from "./design-tokens";
const values = (entries: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(entries).map(([key, value]) => [key, { value }]),
  );
const role = (name: keyof typeof design.colors) => ({
  value: `{colors.${name}}`,
});
const focus = {
  outline: "2px solid",
  outlineColor: "shell.amber",
  outlineOffset: "2px",
};
const panel = {
  bg: "bg.panel",
  color: "fg.default",
  borderColor: "border.subtle",
  borderWidth: "1px",
};
export const config = defineConfig({
  globalCss: {
    html: {
      colorScheme: "dark",
      bg: "bg.canvas",
      "--chakra-colors-focus-ring": "#f59e0b",
    },
    body: {
      bg: "bg.canvas",
      color: "fg.default",
      fontFamily: "body",
      textStyle: "body-md",
    },
    "a, button, input, textarea, select, [tabindex]": { _focusVisible: focus },
    "*, *::before, *::after": {
      _motionReduce: {
        animationDuration: "0.01ms !important",
        transitionDuration: "0.01ms !important",
        scrollBehavior: "auto !important",
      },
    },
  },
  theme: {
    breakpoints: {
      sm: "480px",
      md: "768px",
      lg: "1200px",
      xl: "1440px",
      "2xl": "1600px",
    },
    tokens: {
      colors: values(design.colors),
      spacing: values(design.spacing),
      radii: values(design.rounded),
      fonts: {
        body: { value: '"Geist Variable", sans-serif' },
        heading: { value: '"Geist Variable", sans-serif' },
        mono: { value: '"JetBrains Mono Variable", monospace' },
      },
    },
    semanticTokens: {
      colors: {
        shell: {
          canvas: { value: "#0b0f17" },
          panel: { value: "#111827" },
          header: { value: "#111827e6" },
          card: { value: "#18202f" },
          border: { value: "#262d3d" },
          fg: { value: "#f3f4f6" },
          muted: { value: "#9ca3af" },
          subtle: { value: "#6b7280" },
          amber: { value: "#f59e0b" },
          amberText: { value: "#ffc174" },
          amberBg: { value: "#f59e0b26" },
          amberBorder: { value: "#f59e0b4d" },
          amberHover: { value: "#d97706" },
          online: { value: "#10b981" },
          blue: { value: "#0ea5e9" },
          unreadBg: { value: "#450a0a" },
          unread: { value: "#f87171" },
        },
        bg: {
          DEFAULT: role("background"),
          canvas: role("background"),
          panel: role("surface-container-low"),
          card: role("surface-container"),
          subtle: role("surface-container-low"),
          muted: role("surface-container"),
          emphasized: role("surface-container-high"),
          inverted: role("inverse-surface"),
          overlay: role("surface-container-high"),
          hover: role("surface-container-highest"),
        },
        fg: {
          DEFAULT: role("on-surface"),
          default: role("on-surface"),
          muted: role("on-surface-variant"),
          subtle: role("outline"),
          inverted: role("inverse-on-surface"),
        },
        border: {
          DEFAULT: role("outline-variant"),
          subtle: role("outline-variant"),
          muted: role("outline-variant"),
          emphasized: role("outline"),
          default: role("outline"),
        },
        gray: {
          subtle: { value: "#18202f" },
          muted: { value: "#1e293b" },
          emphasized: { value: "#262d3d" },
          focusRing: { value: "#f59e0b" },
        },
        accent: {
          fg: role("primary"),
          solid: role("primary-container"),
          contrast: role("on-primary"),
          subtle: {
            value:
              "color-mix(in srgb, {colors.primary-container} 12%, transparent)",
          },
        },
        status: {
          error: role("error"),
          errorBg: role("error-container"),
          info: role("tertiary"),
          infoBg: role("tertiary-container"),
        },
      },
    },
    textStyles: Object.fromEntries(
      Object.entries(design.typography).map(([key, style]) => [
        key,
        {
          value: {
            ...style,
            fontFamily: style.fontFamily === "Geist" ? "body" : "mono",
            fontWeight: Number(style.fontWeight),
          },
        },
      ]),
    ),
    layerStyles: {
      panel: { value: panel },
      elevated: {
        value: {
          ...panel,
          bg: "bg.overlay",
          boxShadow: "0 16px 40px rgba(0,0,0,.4)",
        },
      },
    },
    recipes: {
      button: defineRecipe({
        base: {
          borderRadius: "md",
          fontWeight: "500",
          focusRingColor: "shell.amber",
          _focusVisible: focus,
          _disabled: { opacity: 0.4, cursor: "not-allowed" },
        },
        variants: {
          variant: {
            solid: {
              bg: "accent.solid",
              color: "accent.contrast",
              _hover: { bg: "accent.fg" },
              _active: { bg: "primary-fixed-dim" },
              _expanded: { bg: "accent.fg", color: "accent.contrast" },
            },
            outline: {
              ...panel,
              _hover: { bg: "shell.card", borderColor: "shell.amberBorder" },
              _active: { bg: "shell.border" },
              _expanded: {
                bg: "shell.card",
                borderColor: "shell.amberBorder",
                color: "shell.amberText",
              },
            },
            ghost: {
              color: "fg.muted",
              _hover: { bg: "shell.card", color: "shell.fg" },
              _active: { bg: "shell.border", color: "shell.fg" },
              _expanded: { bg: "shell.card", color: "shell.amberText" },
              _focusVisible: { ...focus, bg: "shell.card" },
            },
            plain: {
              color: "shell.fg",
              _hover: { bg: "shell.card", color: "shell.fg" },
              _active: { bg: "shell.border" },
              _expanded: { bg: "shell.card", color: "shell.amberText" },
            },
          },
        },
        defaultVariants: { variant: "solid" },
      }),
      input: defineRecipe({
        base: {
          bg: "bg.canvas",
          borderColor: "border.subtle",
          rounded: "md",
          focusRingColor: "shell.amber",
          _focusVisible: {
            borderColor: "shell.amber",
            outline: "1px solid",
            outlineColor: "shell.amber",
          },
          _invalid: { borderColor: "status.error" },
          _disabled: { opacity: 0.4 },
        },
      }),
      textarea: defineRecipe({
        base: {
          bg: "bg.canvas",
          borderColor: "border.subtle",
          rounded: "md",
          focusRingColor: "shell.amber",
          _focusVisible: {
            borderColor: "shell.amber",
            outline: "1px solid",
            outlineColor: "shell.amber",
          },
          _invalid: { borderColor: "status.error" },
          _disabled: { opacity: 0.4 },
        },
      }),
      badge: defineRecipe({
        base: { fontFamily: "mono", fontWeight: "500", rounded: "sm" },
        variants: {
          variant: {
            subtle: { bg: "accent.subtle", color: "accent.fg" },
            outline: {
              bg: "transparent",
              color: "fg.muted",
              borderWidth: "1px",
              borderColor: "border.subtle",
            },
          },
        },
        defaultVariants: { variant: "subtle" },
      }),
    },
    slotRecipes: {
      card: defineSlotRecipe({
        slots: ["root", "header", "body", "footer", "title", "description"],
        base: {
          root: { ...panel, rounded: "xl", overflow: "hidden" },
          description: { color: "fg.muted" },
        },
        variants: { variant: { outline: { root: panel } } },
      }),
      menu: defineSlotRecipe({
        slots: ["content", "item"],
        base: {
          content: { ...panel, bg: "bg.overlay", rounded: "lg", p: "1.5" },
          item: {
            color: "fg.default",
            rounded: "md",
            _highlighted: { bg: "shell.card", color: "shell.amberText" },
          },
        },
      }),
      breadcrumb: defineSlotRecipe({
        slots: ["link", "separator", "currentLink"],
        base: {
          link: {
            color: "shell.muted",
            _hover: { color: "shell.amberText", textDecoration: "none" },
            _focusVisible: focus,
          },
          separator: { color: "shell.subtle" },
          currentLink: { color: "shell.fg", fontWeight: "600" },
        },
      }),
      drawer: defineSlotRecipe({
        slots: ["content", "backdrop"],
        base: {
          content: { bg: "bg.panel", color: "fg.default" },
          backdrop: { bg: "blackAlpha.700" },
        },
      }),
      tooltip: defineSlotRecipe({
        slots: ["content"],
        base: {
          content: {
            ...panel,
            bg: "bg.overlay",
            color: "fg.default",
            px: "3",
            py: "2",
            rounded: "md",
          },
        },
      }),
    },
  },
});
export const system = createSystem(defaultConfig, config);
