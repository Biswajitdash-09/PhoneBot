# Transcript

## 1. Purpose

The transcript shows every screen and reply of the current call in order, so a desktop or tablet viewer can follow the session without reading over the phone's shoulder. A saved copy appears in the history overlay.

## 2. Anatomy

1. Header: message icon, "Live transcript" title and an "On call" or "Idle" status with a dot when live.
2. Scrollable list of lines.
3. Each line: role avatar ("PB" or "Me"), role label ("PhoneBot" or "You") and the message text.
4. Empty state copy when no call has started.

## 3. Variants and states

- **Idle**: muted status, no dot, empty state message.
- **Live**: purple live dot and "On call"; new lines appear as screens settle.
- **User line**: "Me" avatar with primary or surface emphasis and "You" role label.
- **Bot line**: "PB" avatar with muted surface and "PhoneBot" role label.
- **Overflow**: the list keeps its own scroll and follows the newest line.
- **Saved transcript**: same line anatomy inside the history overlay with a "Saved call transcript" label.

## 4. Tokens and sizing

- Card: `--color-surface-1`, `--color-border` border, `--radius-xl`, `--space-8` padding.
- List: max height `--transcript-max-height` 420 with internal scroll; gap `--space-6`.
- Avatar: `--line-avatar` 24 circle, `--text-xs` weight 700.
- Role label: `--text-xs` muted uppercase tracking; text `--text-sm` ink with line height from the scale.
- Status dot: `--dot-size` 6 in `--color-accent`.

## 5. Interaction and accessibility

- The list is `role="log"`, `aria-live="polite"`, labelled "Call transcript"; screen readers announce new lines without stealing focus.
- Auto-scroll only moves the list's own `scrollTop`; it never scrolls the page.
- Lines wrap long words with `overflow-wrap: anywhere` so the card never causes horizontal overflow.
- The transcript is read-only; actions live on the phone, not in the transcript.

## 6. Content and copy

- Role labels are "PhoneBot" and "You".
- Empty state: "Dial the USSD code to start a call. Every screen and reply appears here as it happens."
- Status words are "On call" and "Idle".

## 7. Do and don't

- **Do** keep the transcript in the tablet and desktop stage, and below the fold on mobile.
- **Do** show the full serialised screen text including options.
- **Don't** include streaming token-by-token noise; add a line when a screen settles.
- **Don't** use the transcript as the primary input surface.
