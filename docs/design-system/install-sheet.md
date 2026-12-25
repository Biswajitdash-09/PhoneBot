# Install sheet

## 1. Purpose

The install sheet explains how to add PhoneBot to a home screen. It opens from the top bar or hero Install button, uses the browser's native install prompt when one is available, and otherwise shows platform-specific steps. The `/design` gallery also renders it inline.

## 2. Anatomy

1. Backdrop with a dimmed overlay.
2. Card header: "Install PhoneBot" or "PhoneBot is installed" title and a close icon button.
3. Intro copy explaining the benefit.
4. Ordered list of three platform steps, or an installed confirmation message.
5. Footer actions: "Not now" and optional primary "Install app" when the browser offers a prompt; "Done" once installed.

## 3. Variants and states

- **Desktop / Android / iOS steps**: chosen from the user agent after mount to avoid hydration mismatch.
- **Native prompt available**: shows the primary "Install app" button that triggers the deferred prompt and closes on acceptance.
- **Installed**: shows the confirmation copy and a single "Done" button.
- **Inline**: rendered as a card in the design gallery without the modal backdrop or focus trap.
- **Closing**: backdrop click, Escape, close icon, "Not now" or "Done".

## 4. Tokens and sizing

- Sheet width: `--sheet-width` 360, anchored to the bottom of the viewport on mobile and centred or bottom-aligned on larger screens.
- Surface: `--color-surface-1`, border `--color-border`, radius `--radius-xl`, shadow `--shadow-lg`.
- Backdrop: `--color-overlay` with `--blur-sheet`.
- Spacing: `--space-9` card padding, `--space-6` gaps between steps; step numbers are `--node-badge` circles in `--color-surface-2` with a border.
- Entry motion: `--duration-base` with `--ease-standard`; reduced motion removes the slide.

## 5. Interaction and accessibility

- The modal card is `role="dialog"`, `aria-modal="true"`, labelled by its title id.
- Focus moves to the close button on open, Tab stays trapped inside the sheet, Escape closes and focus returns to the trigger, and body scroll is locked while open.
- Backdrop clicks close only when the click target is the backdrop itself.
- Inline gallery previews omit `aria-modal` and do not move focus.
- The platform detector runs in an effect and falls back to desktop steps.

## 6. Content and copy

- Title: "Install PhoneBot"; installed title: "PhoneBot is installed".
- Intro: "Add PhoneBot to your home screen for a full-screen, app-like call experience with offline support."
- Steps are short imperative sentences, one action each.
- Buttons: "Install app", "Not now", "Done".

## 7. Do and don't

- **Do** prefer the native install prompt when the browser exposes one.
- **Do** keep three steps or fewer and name the real browser controls.
- **Don't** show the primary install button when no prompt is available.
- **Don't** block the sheet behind a login or an email field.
