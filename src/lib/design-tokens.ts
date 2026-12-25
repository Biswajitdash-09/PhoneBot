/**
 * Typed mirror of the static token values needed in TypeScript (manifest,
 * viewport meta, canvas icon generation). `tokens.test.ts` asserts this stays
 * in sync with `src/styles/tokens.css`.
 */
export const designTokens = {
  color: {
    primary: "#1f2de6",
    accent: "#1f2de6",
    inkInverse: "#0b0c0e",
    white: "#ffffff",
    muted: "#424859",
    border: "#d3d7e0",
    bg: "#eef0f3",
    focusRing: "#1f2de6",
  },
  // The phone keeps its own dark values inside the light page
  device: {
    deviceBg: "#000000",
    deviceInk: "#f5f5f5",
    deviceMuted: "#ababab",
    deviceAccent: "#8ea2ff",
    deviceBorder: "#303030",
  },
  font: {
    sans: 'var(--font-host), system-ui, sans-serif',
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

/** Text and control pairs in use; `tokens.test.ts` measures each and holds it to its floor. */
export const contrastPairs = [
  { fg: "white", bg: "primary", ratio: 8.15, min: 4.5, name: "Primary button label" },
  { fg: "inkInverse", bg: "bg", ratio: 17.14, min: 7, name: "Text on the page" },
  { fg: "muted", bg: "bg", ratio: 7.99, min: 7, name: "Muted text on the page" },
  { fg: "muted", bg: "white", ratio: 9.12, min: 7, name: "Muted text on a card" },
  { fg: "primary", bg: "bg", ratio: 7.14, min: 4.5, name: "Cobalt text on the page" },
  { fg: "deviceInk", bg: "deviceBg", ratio: 19.26, min: 7, name: "Text on the phone" },
  { fg: "deviceMuted", bg: "deviceBg", ratio: 9.14, min: 7, name: "Muted text on the phone" },
  { fg: "deviceAccent", bg: "deviceBg", ratio: 8.76, min: 4.5, name: "Accent on the phone" },
  { fg: "deviceBorder", bg: "deviceInk", ratio: 12.11, min: 7, name: "USSD ink on dialog" },
  { fg: "primary", bg: "deviceInk", ratio: 7.48, min: 4.5, name: "SEND on dialog" },
] as const;
