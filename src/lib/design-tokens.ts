/**
 * Typed mirror of the static token values needed in TypeScript (manifest,
 * viewport meta, canvas icon generation). `tokens.test.ts` asserts this stays
 * in sync with `src/styles/tokens.css`.
 */
export const designTokens = {
  color: {
    primary: "#1a40ff",
    accent: "#9a5cf0",
    inkInverse: "#f5f5f5",
    white: "#ffffff",
    muted: "#ababab",
    border: "#303030",
    bg: "#000000",
    focusRing: "#f5f5f5",
  },
  font: {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  radius: {
    md: 5,
    lg: 14,
    xl: 16,
    pill: 9999,
    device: 48,
  },
  breakpoint: {
    tablet: 641,
    desktop: 1024,
  },
} as const;

/** Pairwise contrast ratios locked by the plan; the never-list must stay below its floor. */
export const contrastPairs = [
  { fg: "white", bg: "primary", ratio: 6.52, min: 4.5, name: "Primary button label" },
  { fg: "border", bg: "inkInverse", ratio: 12.1, min: 7, name: "USSD ink on dialog" },
  { fg: "primary", bg: "inkInverse", ratio: 5.98, min: 4.5, name: "SEND on dialog" },
  { fg: "inkInverse", bg: "bg", ratio: 19.3, min: 7, name: "Strong text on canvas" },
  { fg: "muted", bg: "bg", ratio: 9.14, min: 7, name: "Muted text on canvas" },
  { fg: "muted", bg: "border", ratio: 5.74, min: 4.5, name: "Muted text on raised surface" },
  { fg: "accent", bg: "bg", ratio: 5.16, min: 4.5, name: "Accent emphasis on canvas" },
  { fg: "primary", bg: "bg", ratio: 3.22, min: 3, max: 4.5, name: "Primary large text/UI on canvas only" },
  { fg: "accent", bg: "border", ratio: 3.24, min: 3, max: 4.5, name: "Accent UI on raised surface only" },
  { fg: "accent", bg: "inkInverse", ratio: 3.73, min: 3, max: 4.5, name: "Caret on dialog (non-text)" },
  { fg: "white", bg: "accent", ratio: 4.07, max: 4.5, name: "Never: white on accent" },
  { fg: "muted", bg: "inkInverse", ratio: 2.11, max: 3, name: "Never: muted on dialog" },
] as const;
