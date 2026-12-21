# Buttons

## 1. Purpose

Buttons are the single action primitive across the showcase and the phone UI. The system defines a filled primary button for the call-to-action, a secondary card-style button for adjacent actions, a ghost button for icon-only or quiet actions, and the filled call button on the dialer.

## 2. Anatomy

1. Optional leading icon sized with `--icon-sm` or `--icon-md`.
2. Text label in sentence case.
3. Optional trailing hint or count on shortcut cards, kept outside the button itself.

Icon-only buttons keep the same square footprint and rely on `aria-label`.

## 3. Variants and states

- **Primary** (`.btn-primary`): blue fill, white label, used for "Start a call", "Install app" in the sheet and the toast refresh.
- **Secondary** (`.btn-secondary`): `surface-1` card with border and subtle inset ring; used for "Install app" in the hero and "Not now" in the sheet.
- **Ghost** (`.btn-ghost`): transparent fill, muted icon or label, hover fills with `surface-2`; used for back, close and mute.
- **Small** (`.btn-sm`): compact height `--control-sm` 36 for top bar and inline actions; never used as the only action on mobile.
- **Call button**: circular `--call-size` 64 primary button with white icon and `shadow-xl`.
- States for all variants: rest, hover, active, focus-visible, disabled at `--state-disabled-opacity`, and busy with a spinner.

## 4. Tokens and sizing

- Minimum height and width for touch actions: `--tap-min` 44; `.btn-sm` is allowed only in dense desktop chrome.
- Radius: `--radius-pill` for buttons, `--radius-lg` for cards and sheets.
- Colours: primary uses `--color-primary` and `--color-white`; secondary uses `--color-surface-1`, `--color-border` and `--color-ink-inverse`; ghost uses `--color-muted` with `--color-surface-2` hover.
- Focus: `--focus-ring-width` 2 in `--color-focus-ring` with `--focus-ring-offset` 2.
- Motion: background and transform transitions use `--duration-fast` and `--ease-standard`.

## 5. Interaction and accessibility

- Use native `<button type="button">` for actions and `<a>` for navigation; never attach click handlers to divs.
- Icon-only buttons require an `aria-label` that names the action, not the icon.
- Toggle buttons expose `aria-pressed`.
- Disabled buttons use the native `disabled` attribute so they leave the tab order.
- Buttons never shrink below their text; labels wrap only inside cards, not inside pill buttons.

## 6. Content and copy

- Labels are sentence case: "Start a call", "Install app", "Not now", "Refresh", "Later".
- Icon-only labels describe the outcome: "Back to dialer", "Close install steps", "Mute key tones".
- Avoid "Click here" and avoid exclamation marks in actions.

## 7. Do and don't

- **Do** keep one primary action per surface.
- **Do** pair a secondary action with the primary one in sheets and hero rows.
- **Don't** place white text on accent purple or primary blue text on a dark surface.
- **Don't** use ghost buttons for destructive or irreversible actions.
- **Don't** add custom sizes outside `--control-sm`, `--tap-min`, `--call-size` and the icon tokens.
