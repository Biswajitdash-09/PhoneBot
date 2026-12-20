import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contrastPairs, designTokens } from "@/lib/design-tokens";

const root = process.cwd();
const tokensCss = readFileSync(path.join(root, "src", "styles", "tokens.css"), "utf8");

function cssValue(name: string): string {
  const match = tokensCss.match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing token ${name}`);
  return match[1].trim();
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function ratio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const colorMap: Record<string, string> = {
  primary: designTokens.color.primary,
  accent: designTokens.color.accent,
  inkInverse: designTokens.color.inkInverse,
  white: designTokens.color.white,
  muted: designTokens.color.muted,
  border: designTokens.color.border,
  bg: designTokens.color.bg,
  focusRing: designTokens.color.focusRing,
};

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...filesUnder(full));
    else if (/\.(ts|tsx|css)$/.test(entry)) out.push(full);
  }
  return out;
}

describe("design tokens", () => {
  it("typed mirror matches tokens.css colour tokens", () => {
    expect(cssValue("--color-primary")).toBe(designTokens.color.primary);
    expect(cssValue("--color-accent")).toBe(designTokens.color.accent);
    expect(cssValue("--color-ink-inverse")).toBe(designTokens.color.inkInverse);
    expect(cssValue("--color-white")).toBe(designTokens.color.white);
    expect(cssValue("--color-muted")).toBe(designTokens.color.muted);
    expect(cssValue("--color-border")).toBe(designTokens.color.border);
    expect(cssValue("--color-bg")).toBe(designTokens.color.bg);
    expect(cssValue("--color-focus-ring")).toBe(designTokens.color.focusRing);
  });

  it("locks the palette to the approved values only", () => {
    expect(designTokens.color).toEqual({
      primary: "#1a40ff",
      accent: "#9a5cf0",
      inkInverse: "#f5f5f5",
      white: "#ffffff",
      muted: "#ababab",
      border: "#303030",
      bg: "#000000",
      focusRing: "#f5f5f5",
    });
  });

  it("every documented contrast pair matches its measured ratio and bounds", () => {
    for (const pair of contrastPairs) {
      const measured = ratio(colorMap[pair.fg], colorMap[pair.bg]);
      expect(Math.abs(measured - pair.ratio), pair.name).toBeLessThan(0.15);
      if ("min" in pair && pair.min !== undefined) {
        expect(measured, `${pair.name} min`).toBeGreaterThanOrEqual(pair.min);
      }
      if ("max" in pair && pair.max !== undefined) {
        expect(measured, `${pair.name} max`).toBeLessThan(pair.max);
      }
    }
  });

  it("never-list stays forbidden: muted/accent on light, primary on dark, white on accent", () => {
    expect(ratio(designTokens.color.muted, designTokens.color.inkInverse)).toBeLessThan(3);
    expect(ratio(designTokens.color.accent, designTokens.color.inkInverse)).toBeLessThan(4.5);
    expect(ratio(designTokens.color.primary, designTokens.color.bg)).toBeLessThan(4.5);
    expect(ratio(designTokens.color.white, designTokens.color.accent)).toBeLessThan(4.5);
    expect(ratio(designTokens.color.primary, designTokens.color.border)).toBeLessThan(4.5);
    const names = contrastPairs.map((pair) => pair.name).join(" | ");
    expect(names).toContain("Never: white on accent");
    expect(names).toContain("Never: muted on dialog");
  });

  it("no raw hex, px or ms values outside tokens.css and the typed mirror", () => {
    const offenders: string[] = [];
    for (const file of filesUnder(path.join(root, "src"))) {
      const rel = path.relative(root, file).replace(/\\/g, "/");
      if (rel === "src/styles/tokens.css" || rel === "src/lib/design-tokens.ts") continue;
      const text = readFileSync(file, "utf8");
      text.split(/\r?\n/).forEach((line, index) => {
        if (/#[0-9a-fA-F]{3,8}\b/.test(line) || /\b\d+(\.\d+)?px\b/.test(line) || /\b\d+(\.\d+)?ms\b/.test(line)) {
          offenders.push(`${rel}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
