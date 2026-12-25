# PhoneBot design system

PhoneBot recreates the USSD phone experience: a black canvas, one vivid blue action colour, a purple accent, and a light dialog card that reads like a real SIM toolkit prompt. This folder is the written contract that goes with the live gallery at `/design`.

## Source of truth

| Layer | File | Rule |
| --- | --- | --- |
| Tokens | `src/styles/tokens.css` | The only file allowed to declare raw hex, pixel or millisecond values. |
| Typed mirror | `src/lib/design-tokens.ts` | Mirrors palette values and the contrast table for tests and runtime metadata. |
| Component styles | `src/styles/components.css` | Consumes tokens through `var(--token)` or Tailwind theme utilities only. |
| Components | `src/components/*.tsx` | Presentational, prop-driven, no inline colour or size literals. |
| Guard tests | `tests/tokens.test.ts` | Fails on raw values, palette drift, or contrast regressions. |

Every change to a visual value starts in `tokens.css`, then flows to components. If a value is needed in TypeScript, add it to the mirror and to the test.

## Palette

| Token | Page | Phone | Role |
| --- | --- | --- | --- |
| `--color-primary` | `#1f2de6` | `#1f2de6` | Call button, primary actions, SEND label. |
| `--color-accent` | `#1f2de6` | `#8ea2ff` | Badges and live dots. |
| `--color-ink-inverse` | `#0b0c0e` | `#f5f5f5` | Main text; on the phone also the dialog background. |
| `--color-white` | `#ffffff` | `#ffffff` | Text and icons on primary only. |
| `--color-muted` | `#424859` | `#ababab` | Secondary text. |
| `--color-border` | `#d3d7e0` | `#303030` | Hairlines; on the phone also the USSD ink. |
| `--color-bg` | `#eef0f3` | `#000000` | Canvas. |
| `--color-surface-1` | `#ffffff` | `#161616` | Cards and panels. |

The page is light and the phone stays dark. The overrides live in one `.phone-frame, .ussd-dialog` block in `tokens.css`.

### Contrast

Every pair in `contrastPairs` is measured by `tests/tokens.test.ts`. Text pairs must reach 4.5:1.

Feedback never relies on colour. Correct and incorrect quiz results use copy, an icon and font weight; the meta label reads "Correct" or "Not quite".

## Typography

One system stack (`--font-sans`) keeps the app native and fast. The scale is `xs` 11, `sm` 13, `base` 16, `lg` 20, `xl` 25, `2xl` 31, `3xl` 39, `4xl` 49. Body copy uses `base`; the USSD dialog uses `base` with generous line height; display headings use `3xl`/`4xl` and tight leading. Numbers that change over time (countdowns, page numbers, step keys) use the `.tabular` class.

## Spacing, shape and elevation

Spacing follows a 2-unit base (`--spacing: 2px`), with named steps `--space-1` through `--space-14`. Radii are `md` 5, `lg` 14, `xl` 16, `pill` 9999 and the device bezel `device` 48. Cards use `surface-1`, a `1px` border and `shadow-sm`. The primary call button uses `shadow-xl` and a white icon.

## Motion

Use `--ease-standard` with `--duration-fast` 150ms, `--duration-base` 200ms or `--duration-slow` 300ms. `prefers-reduced-motion` collapses animation to `--duration-instant`. The "USSD code running…" overlay has a minimum visible time of `--duration-min-overlay` 400ms so dialing never flashes.

## Layout and breakpoints

| Range | Layout |
| --- | --- |
| Mobile, up to 640 | Frameless full-height phone; page content follows below. |
| Tablet, 641–1023 | Phone on the left, live stage panel on the right, sections below. |
| Desktop, 1024 and up | Top bar, left sidebar, content column and sticky scaled phone. |

Height variants `short` (max-height 961) and `shorter` (max-height 800) scale the phone so the whole device stays in view on laptop screens. Width variants `tab`, `tabmd`, `desk` and `deskwide` are declared in `tokens.css`.

## Component guideline template

Every component guideline in this folder uses seven sections:

1. **Purpose** — what problem the component solves and where it appears.
2. **Anatomy** — the parts and their order.
3. **Variants and states** — every visual or interactive state that must be designed.
4. **Tokens and sizing** — the exact tokens and structural sizes the component may use.
5. **Interaction and accessibility** — keyboard, pointer, focus, labels and announcements.
6. **Content and copy** — voice, casing, length and punctuation rules.
7. **Do and don't** — the short rules that prevent drift.

## Component index

- [USSD dialog](./ussd-dialog.md)
- [Keypad and dialer](./keypad-dialer.md)
- [Secondary, ghost and primary buttons](./buttons.md)
- [Sidebar link](./sidebar-link.md)
- [Recents thread](./recents-thread.md)
- [Menu map](./menu-map.md)
- [Transcript](./transcript.md)
- [Install sheet](./install-sheet.md)
- [Update toast](./update-toast.md)
- [Countdown ring](./countdown-ring.md)
- [Mute toggle](./mute-toggle.md)

## Verification

- `pnpm test` runs token, contrast, USSD, engine and OpenRouter tests.
- `pnpm test:e2e` runs Playwright flows on the demo server.
- `/design` renders every token, state and responsive frame for visual review.
- The [definition of done](./definition-of-done.md) checklist applies to every UI change.
