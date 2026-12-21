# Update toast

## 1. Purpose

The update toast tells the user that a new service worker version is waiting and offers a one-tap refresh. It appears at the bottom of the viewport, above other content, and only when the service worker reports a waiting update.

## 2. Anatomy

1. Status text: "A new version of PhoneBot is ready."
2. Primary small button: "Refresh".
3. Ghost small button: "Later".

## 3. Variants and states

- **Hidden**: renders nothing when `open` is false.
- **Visible**: fixed bottom-centre toast with a surface card, border and shadow.
- **Dismissed**: "Later" hides the toast without reloading; the waiting worker stays until the next visit.
- **Refreshed**: "Refresh" asks the service worker to skip waiting and reloads the page.

## 4. Tokens and sizing

- Width: `--toast-width` 340 maximum; padding `--space-4` with `--space-8` before the text; radius `--radius-pill`.
- Surface: `--color-surface-2` with `--color-border`; text `--color-ink-inverse`.
- Buttons: `.btn-sm` sizing, at least `--control-sm` 36 tall, spaced `--space-2`.
- Stacking: `--z-toast`; entry uses `--duration-slow`; auto-dismiss timing token is `--duration-toast` 4000 when used by hosts.

## 5. Interaction and accessibility

- The toast is `role="status"` and `aria-live="polite"` so it is announced without interrupting.
- Both actions are native buttons with visible focus rings.
- It never traps focus and never covers the primary call button on mobile for long; the host decides when to show it.
- The toast is dismissed by choosing an action; it does not rely on a hover-only close icon.

## 6. Content and copy

- Text is one sentence: "A new version of PhoneBot is ready."
- Actions are "Refresh" and "Later"; avoid "OK" and "Cancel" here because neither describes the outcome.

## 7. Do and don't

- **Do** keep the toast short and single-line on desktop, wrapping cleanly on mobile.
- **Do** make "Refresh" the primary action.
- **Don't** show the toast during an active streamed answer; let the call finish first.
- **Don't** add a third action or a countdown timer to the toast.
