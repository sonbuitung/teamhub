// Unit tests for Kanban column color parsing, HSV conversion, and tinted header style generation.
import { describe, expect, it } from "vitest";
import {
  getColumnAccentStyles,
  hexToHsv,
  hexToRgba,
  hsvToHex,
  isValidColumnAccent,
  normalizeHexColor,
  resolveColumnAccentHex,
} from "@/components/workspace/column-colors";

describe("column-colors utilities", () => {
  it("normalizes short and full hex codes and rejects invalid inputs", () => {
    expect(normalizeHexColor("#ABC")).toBe("#aabbcc");
    expect(normalizeHexColor(" #F59E0B ")).toBe("#f59e0b");
    expect(normalizeHexColor("#12345")).toBeNull();
    expect(normalizeHexColor("not-a-color")).toBeNull();
  });

  it("validates both legacy preset names and custom hex colors", () => {
    expect(isValidColumnAccent("amber")).toBe(true);
    expect(isValidColumnAccent("emerald")).toBe(true);
    expect(isValidColumnAccent("#e11d48")).toBe(true);
    expect(isValidColumnAccent("#0f8")).toBe(true);
    expect(isValidColumnAccent("unknown")).toBe(false);
    expect(isValidColumnAccent("#zzzzzz")).toBe(false);
  });

  it("resolves legacy names, custom hex colors, and defaults cleanly", () => {
    expect(resolveColumnAccentHex("sky")).toBe("#38bdf8");
    expect(resolveColumnAccentHex("#E11D48")).toBe("#e11d48");
    expect(resolveColumnAccentHex("invalid")).toBe("#f59e0b");
    expect(resolveColumnAccentHex(undefined)).toBe("#f59e0b");
  });

  it("converts hex to rgba and builds header gradient styles", () => {
    expect(hexToRgba("#f59e0b", 0.25)).toBe("rgba(245, 158, 11, 0.25)");
    const styles = getColumnAccentStyles("#e11d48");
    expect(styles.hex).toBe("#e11d48");
    expect(styles.headerBg).toContain("rgba(225, 29, 72");
    expect(styles.badgeBorder).toBe("rgba(225, 29, 72, 0.42)");
  });

  it("round-trips primary colors between hex and HSV", () => {
    const redHsv = hexToHsv("#ff0000");
    expect(redHsv).toEqual({ h: 0, s: 100, v: 100 });
    expect(hsvToHex(redHsv.h, redHsv.s, redHsv.v)).toBe("#ff0000");

    const cyanHsv = hexToHsv("#00ffff");
    expect(cyanHsv).toEqual({ h: 180, s: 100, v: 100 });
    expect(hsvToHex(cyanHsv.h, cyanHsv.s, cyanHsv.v)).toBe("#00ffff");
  });
});
