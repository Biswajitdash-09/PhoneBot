# Definition of done

Use this checklist for every UI change in PhoneBot. A change is done when every item is true or has a written exception in the pull request.

## Tokens and palette

- [ ] Every colour, radius, shadow, duration, easing, spacing step and structural size comes from `src/styles/tokens.css` or its typed mirror.
- [ ] No raw hex, pixel or millisecond literal appears in `src/` outside `tokens.css` and `design-tokens.ts`; `pnpm test` passes the guard test.
- [ ] Any new token is declared in `tokens.css` with a one-line comment and, when needed in TypeScript, added to `design-tokens.ts` with a test assertion.
- [ ] The palette never-list is respected: no muted or accent text on the light dialog, no primary blue text on black below large sizes, no white on accent, no primary on `#303030`.

## Contrast and feedback

- [ ] Text pairs meet the documented ratios: 7:1 for body copy, 4.5:1 for normal text and controls, 3:1 for large text and non-text UI.
- [ ] Success and error feedback uses copy, an icon and weight, never colour alone.
- [ ] Focus-visible styling is visible on every interactive control against its own background.

## Layout and responsiveness

- [ ] Layouts have no horizontal scroll at 390, 820 and 1440 widths.
- [ ] The phone is frameless and full-height on mobile, sits left with the side stage on tablet and stays sticky with the sidebar on desktop.
- [ ] The phone scales within the viewport on short and shorter desktop heights without clipping the dialog or call button.
- [ ] The USSD dialog fits inside the viewport at every breakpoint and scrolls its body instead of clipping long text.

## USSD behaviour

- [ ] Every reachable screen serialises to 182 characters or fewer and is covered by a test.
- [ ] Answers stream tokens into the dialog after the minimum overlay, then paginate with "1. More" from the stored buffer without a second model call.
- [ ] Quizzes are non-streamed structured JSON with A/B/C choices; malformed model output falls back to the quiz bank.
- [ ] Tapping an option fills the reply box and never auto-submits; Send/OK confirms.
- [ ] Invalid input repeats the current screen; `9` returns to the main menu; `0` exits; Cancel ends the call.
- [ ] Expiry at 60 seconds shows the expired screen on the next input; in-flight answers finish and persist; re-dial starts a fresh menu.
- [ ] All models failing shows "All lines are busy. Please try again shortly." with Retry; a dropped stream keeps partial text with Retry.

## Interaction and accessibility

- [ ] Every control has at least a 44-unit target, a text or aria label and a visible focus ring.
- [ ] Dialogs use `role="dialog"`, `aria-modal`, an accessible name, Escape handling and focus management where appropriate.
- [ ] Live regions announce loading, streaming and new transcript lines without stealing focus.
- [ ] Motion respects `prefers-reduced-motion` and stays within the standard duration tokens.
- [ ] The app works with keyboard only and with a screen reader for dialing, options, reply input and closing overlays.

## States and content

- [ ] Loading, empty, offline, busy, rate-limited, expired and ended states each have a designed screen.
- [ ] Copy is plain ASCII in USSD screens, sentence case for actions, and uses the PhoneBot brand only.
- [ ] The main menu greets with "Welcome to PhoneBot!" and "Your AI companion."
- [ ] No placeholder, lorem ipsum, or developer-only text is visible in production routes.

## PWA, security and quality gates

- [ ] Manifest, icons and service worker are served; offline reload serves the cached shell and the offline demo works.
- [ ] CSP and security headers from `src/proxy.ts` remain in place and `/design` iframes still load.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.
- [ ] `pnpm test:e2e` passes the desktop flow, responsive, offline and design gallery checks.
- [ ] `/design` and the three target viewports have been visually reviewed after the change.
