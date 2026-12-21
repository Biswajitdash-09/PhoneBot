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

| Token | Value | Role |
| --- | --- | --- |
| `--color-primary` | `#1a40ff` | Call button, primary actions, SEND label, focus emphasis on the dialog. |
| `--color-accent` | `#9a5cf0` | Brand highlights, large display text on black, dialog caret, active badges. |
| `--color-ink-inverse` | `#f5f5f5` | Primary text on black, dialog background. |
| `--color-white` | `#ffffff` | Text and icons on primary blue only. |
| `--color-muted` | `#ababab` | Secondary text on black and raised surfaces. |
| `--color-border` | `#303030` | Borders, raised surfaces, USSD ink on the light dialog. |
| `--color-bg` | `#000000` | Canvas. |
| `--color-surface-1` | 45% border mixed into black | Cards and panels. |
| `--color-surface-2` | `#303030` | Raised controls and hover fills. |
| `--color-overlay` | black at 65% | Dialog and sheet backdrops. |
| `--color-focus-ring` | `#f5f5f5` | Keyboard focus ring. |

### Contrast never-list

These pairs are forbidden as text or meaningful UI and are enforced by `tests/tokens.test.ts`:

- Never put muted `#ababab` or accent `#9a5cf0` text on the light dialog `#f5f5f5`.
- Never put primary `#1a40ff` text on black below large display sizes; use it for large text or UI accents only.
- Never put white text on accent purple.
- Never put primary blue on `#303030`.
- Never use a colour outside the palette and approved extensions.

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
