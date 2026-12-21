// Color utilities for Kanban columns supporting both legacy preset keys and arbitrary hex colors.

export interface ColumnColorPreset {
  name: string;
  hex: string;
}

export const DEFAULT_COLUMN_ACCENT_HEX = "#f59e0b";

export const LEGACY_COLUMN_ACCENTS: Record<string, string> = {
  amber: "#f59e0b",
  sky: "#38bdf8",
  purple: "#a78bfa",
  emerald: "#34d399",
};

export const COLUMN_COLOR_PRESETS: ColumnColorPreset[] = [
  { name: "Hổ phách", hex: "#f59e0b" },
  { name: "Xanh dương", hex: "#38bdf8" },
  { name: "Tím", hex: "#a78bfa" },
  { name: "Xanh ngọc", hex: "#34d399" },
  { name: "Hồng san hô", hex: "#fb7185" },
  { name: "Cam sáng", hex: "#fb923c" },
  { name: "Chàm", hex: "#818cf8" },
  { name: "Ngọc lam", hex: "#2dd4bf" },
  { name: "Hồng phấn", hex: "#f472b6" },
  { name: "Xanh chanh", hex: "#a3e635" },
  { name: "Đỏ tươi", hex: "#f87171" },
  { name: "Xanh lơ", hex: "#22d3ee" },
];

const HEX_SHORT_RE = /^#([0-9a-f]{3})$/i;
const HEX_FULL_RE = /^#([0-9a-f]{6})$/i;

// Normalize #rgb or #rrggbb into lowercase #rrggbb, returning null for invalid strings.
export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  const fullMatch = HEX_FULL_RE.exec(trimmed);
  if (fullMatch) return `#${fullMatch[1].toLowerCase()}`;
  const shortMatch = HEX_SHORT_RE.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].toLowerCase().split("");
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

export function isValidColumnAccent(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  return Boolean(LEGACY_COLUMN_ACCENTS[trimmed] || normalizeHexColor(trimmed));
}

// Resolve legacy named accent ("amber", "sky", ...) or custom hex into a normalized #rrggbb color.
export function resolveColumnAccentHex(accentColor?: string | null): string {
  if (!accentColor) return DEFAULT_COLUMN_ACCENT_HEX;
  const key = accentColor.trim().toLowerCase();
  if (LEGACY_COLUMN_ACCENTS[key]) return LEGACY_COLUMN_ACCENTS[key];
  return normalizeHexColor(key) ?? DEFAULT_COLUMN_ACCENT_HEX;
}

// Convert a hex color to an rgba() CSS string for translucent dark-surface tints.
export function hexToRgba(hex: string, alpha: number): string {
  const normalized = resolveColumnAccentHex(hex);
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Convert a hex color into HSV (h: 0-360, s: 0-100, v: 0-100) for interactive color picker controls.
export function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const normalized = resolveColumnAccentHex(hex);
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (delta / max) * 100;
  const v = max * 100;
  return { h: Math.round(h), s: Math.round(s), v: Math.round(v) };
}

// Convert HSV (h: 0-360, s: 0-100, v: 0-100) into a normalized lowercase #rrggbb hex string.
export function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const val = Math.max(0, Math.min(100, v)) / 100;

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let r1: number;
  let g1: number;
  let b1: number;
  if (hue < 60) [r1, g1, b1] = [c, x, 0];
  else if (hue < 120) [r1, g1, b1] = [x, c, 0];
  else if (hue < 180) [r1, g1, b1] = [0, c, x];
  else if (hue < 240) [r1, g1, b1] = [0, x, c];
  else if (hue < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const toHex = (channel: number) =>
    Math.round((channel + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

// Compute tinted surface, border, and badge styles for a Kanban column header from its accent color.
export function getColumnAccentStyles(accentColor?: string | null) {
  const hex = resolveColumnAccentHex(accentColor);
  return {
    hex,
    dotGlow: `0 0 8px ${hexToRgba(hex, 0.65)}`,
    headerBg: `linear-gradient(135deg, ${hexToRgba(hex, 0.28)} 0%, ${hexToRgba(hex, 0.11)} 100%)`,
    listHeaderBg: `linear-gradient(90deg, ${hexToRgba(hex, 0.22)} 0%, ${hexToRgba(hex, 0.07)} 100%)`,
    headerBorderBottom: hexToRgba(hex, 0.34),
    columnBorder: hexToRgba(hex, 0.24),
    badgeBg: hexToRgba(hex, 0.22),
    badgeBorder: hexToRgba(hex, 0.42),
  };
}
